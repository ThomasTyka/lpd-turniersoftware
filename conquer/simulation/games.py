import numpy as np
from board import *

_CAL_S = np.array([15, 20, 25, 30, 35, 40, 45, 50, 55, 60, 70, 80, 90, 110, 140], float)
_CAL_A = np.array([65.2, 52.0, 44.8, 40.9, 38.4, 36.5, 34.8, 33.4, 32.0, 30.8, 28.6, 26.3, 24.4, 21.0, 17.0])

def avg_to_sigma(a):
    return np.interp(a, _CAL_A[::-1], _CAL_S[::-1])

def make_players(nsim, nplayers, event_avg, rng, sd=5.0):
    """Spieler-Averages ~ N(event_avg, sd), begrenzt 18..65 -> sigma"""
    av = np.clip(rng.normal(event_avg, sd, (nsim, nplayers)), 18, 65)
    return avg_to_sigma(av)

def cur_sigma(sig, start, d):
    visit = d // 3
    p = (start + visit) % sig.shape[1]
    return sig[np.arange(sig.shape[0]), p]

# ---------- Checkout-Strategie (Single Out) ----------
_CO = np.zeros(1002, dtype=int)
for r in range(1, 1002):
    if r > 60:
        _CO[r] = tid(TR, 20)
    elif r <= 20:
        _CO[r] = tid(OS, r)
    elif r <= 40:
        _CO[r] = tid(OS, r - 20)
    else:
        _CO[r] = tid(OS, 20)

def x01(sig, start, ndarts, rng, start_score, repeat=False):
    """Single Out. repeat=False: Aufnahme des Checks (0 = kein Check). repeat=True: Anzahl Checks."""
    n = sig.shape[0]
    rem = np.full(n, start_score)
    vstart = rem.copy()
    dead = np.zeros(n, bool)     # Rest der Aufnahme verfallen (Bust/Check)
    done = np.zeros(n, bool)
    check_visit = np.zeros(n, int)
    checks = np.zeros(n, int)
    for d in range(ndarts):
        if d % 3 == 0:
            vstart = rem.copy(); dead[:] = False
        act = ~dead & ~done
        s = cur_sigma(sig, start, d)
        _, ring, val, _ = throw(_CO[rem], s, rng)
        new = rem - val
        bust = act & (new < 0)
        fin = act & (new == 0)
        ok = act & (new > 0)
        rem = np.where(ok, new, rem)
        rem = np.where(bust, vstart, rem)
        dead |= bust
        if repeat:
            checks += fin
            rem = np.where(fin, start_score, rem)
            dead |= fin
        else:
            check_visit = np.where(fin, d // 3 + 1, check_visit)
            done |= fin
    return checks if repeat else check_visit

def highscore(sig, start, ndarts, rng):
    tot = np.zeros(sig.shape[0])
    t = np.full(sig.shape[0], tid(TR, 20))
    for d in range(ndarts):
        _, _, val, _ = throw(t, cur_sigma(sig, start, d), rng)
        tot += val
    return tot

def around_clock(sig, start, ndarts, rng, random_num=False):
    n = sig.shape[0]
    cur = rng.integers(1, 21, n) if random_num else np.ones(n, int)
    hits = np.zeros(n, int)
    for d in range(ndarts):
        num, ring, _, _ = throw(tid(OS, cur), cur_sigma(sig, start, d), rng)   # Ziel: große äußere Single
        h = (num == cur) & (ring >= 1) & (ring <= 4)
        hits += h
        if random_num:
            newn = rng.integers(1, 20, n)
            newn = np.where(newn >= cur, newn + 1, newn)   # neue Zahl ≠ alte
            cur = np.where(h, newn, cur)
        else:
            cur = np.where(h, cur % 20 + 1, cur)
    return hits

def count_ring(sig, start, ndarts, rng, kind):
    n = sig.shape[0]
    hits = np.zeros(n, int)
    if kind == 'double':
        t = tid(DB, 20)
    elif kind == 'triple':
        t = tid(TR, 20)
    else:
        t = tid(OS, 20)
    t = np.full(n, t)
    for d in range(ndarts):
        num, ring, _, idx = throw(t, cur_sigma(sig, start, d), rng)
        if kind == 'double':
            hits += ring == 4
        elif kind == 'triple':
            hits += ring == 2
        else:  # schwarze Single-Felder
            hits += ((ring == 1) | (ring == 3)) & (idx % 2 == 0)
    return hits

def own_number(sig, start, ndarts, rng):
    n = sig.shape[0]
    num_t = rng.integers(1, 21, n)
    pts = np.zeros(n, int)
    for d in range(ndarts):
        num, ring, _, _ = throw(tid(TR, num_t), cur_sigma(sig, start, d), rng)
        m = np.choose(ring, [0, 1, 3, 1, 2, 0, 0])
        pts += np.where(num == num_t, m, 0)
    return pts

def cricket(sig, start, ndarts, rng, numbers):
    n = sig.shape[0]
    nums = np.array(numbers)
    marks = np.zeros((n, len(nums)), int)
    for d in range(ndarts):
        openmask = marks < 3
        first = np.argmax(openmask, axis=1)
        allc = ~openmask.any(axis=1)
        target = nums[first]
        num, ring, _, _ = throw(tid(TR, target), cur_sigma(sig, start, d), rng)
        m = np.choose(ring, [0, 1, 3, 1, 2, 0, 0])
        for j, v in enumerate(nums):
            marks[:, j] = np.minimum(3, marks[:, j] + np.where((num == v) & ~allc, m, 0))
    return (marks >= 3).sum(axis=1), marks.sum(axis=1)

# Tic-Tac-Toe: Typ (0=S,1=D,2=T) nach (i+j)%3 -> Gegendiagonale = 3 Single
_TTT_TYPE = np.array([(i + j + 1) % 3 for i in range(3) for j in range(3)])
_LINES = np.array([[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]])
_LM = np.zeros((8, 9));
for k, l in enumerate(_LINES): _LM[k, l] = 1
def tictactoe(sig, start, ndarts, rng, types=None, return_cells=False):
    _T = _TTT_TYPE if types is None else np.array(types)
    n = sig.shape[0]
    nums = np.array([rng.permutation(20)[:9] + 1 for _ in range(n)])
    closed = np.zeros((n, 9), bool)
    php = np.array([0.40, 0.06, 0.05])[_T]       # grobe Treffer-Wahrscheinlichkeit für die Zielwahl
    kind_of = np.array([OS, DB, TR])[_T]
    for d in range(ndarts):
        lc = closed.astype(float) @ _LM.T                 # geschlossene Zellen je Linie
        # Linien noch möglich (alle offen=0..2) -> Gewicht
        w = (1 + lc) @ _LM * 1.0                          # je Zelle
        val = np.where(closed, -1, php * w)
        c = np.argmax(val, axis=1)
        tnum = nums[np.arange(n), c]
        t = tid(kind_of[c], tnum)
        num, ring, _, _ = throw(t, cur_sigma(sig, start, d), rng)
        typ = np.select([(ring == 1) | (ring == 3), ring == 4, ring == 2], [0, 1, 2], -1)
        for j in range(9):
            closed[:, j] |= (num == nums[:, j]) & (typ == _T[j])
    lines = (closed.astype(int) @ _LM.T.astype(int)) == 3
    if return_cells:
        return lines.sum(axis=1), closed.sum(axis=1)
    return lines.sum(axis=1)

def shanghai(sig, start, ndarts, rng):
    n = sig.shape[0]
    num_t = rng.integers(1, 21, n)
    have = np.zeros((n, 3), bool)   # S, D, T
    sh = np.zeros(n, int)
    for d in range(ndarts):
        t = np.where(~have[:, 2], tid(TR, num_t), np.where(~have[:, 1], tid(DB, num_t), tid(OS, num_t)))
        num, ring, _, _ = throw(t, cur_sigma(sig, start, d), rng)
        on = num == num_t
        have[:, 0] |= on & ((ring == 1) | (ring == 3))
        have[:, 1] |= on & (ring == 4)
        have[:, 2] |= on & (ring == 2)
        full = have.all(axis=1)
        sh += full
        have[full] = False
    return sh

def close_board(sig, start, ndarts, rng):
    n = sig.shape[0]
    closed = np.zeros((n, 40), bool)  # 0..19 außen (Board-Reihenfolge), 20..39 innen
    for d in range(ndarts):
        first = np.argmax(~closed, axis=1)
        pos = first % 20
        kind = np.where(first < 20, OS, IS)
        t = tid(kind, ORDER_ARR[pos])
        num, ring, _, idx = throw(t, cur_sigma(sig, start, d), rng)
        f = np.where(ring == 3, idx, np.where(ring == 1, idx + 20, -1))
        rows = np.where(f >= 0)[0]
        closed[rows, f[rows]] = True
    return closed.sum(axis=1)

_AIM_MID = np.array([[103*np.cos(np.radians(90-18*i)), 103*np.sin(np.radians(90-18*i))] for i in range(20)])
def close_board_smart(sig, start, ndarts, rng):
    """Close the Board: ist eine Zahl innen und außen offen, wird auf den Triple-Ring dazwischen gezielt."""
    n = sig.shape[0]; closed = np.zeros((n, 40), bool)
    for d in range(ndarts):
        oo = ~closed[:, :20]; oi = ~closed[:, 20:]; both = oo & oi
        hb = both.any(1); ib = np.argmax(both, 1); io = np.argmax(oo, 1); ii = np.argmax(oi, 1); uo = oo.any(1)
        to = AIM[tid(OS, ORDER_ARR[io])]; ti = AIM[tid(IS, ORDER_ARR[ii])]
        x = np.where(hb, _AIM_MID[ib, 0], np.where(uo, to[:, 0], ti[:, 0]))
        y = np.where(hb, _AIM_MID[ib, 1], np.where(uo, to[:, 1], ti[:, 1]))
        s = cur_sigma(sig, start, d)
        num, ring, _, idx = hit(x + rng.normal(0, 1, n) * s, y + rng.normal(0, 1, n) * s)
        f = np.where(ring == 3, idx, np.where(ring == 1, idx + 20, -1))
        rows = np.where(f >= 0)[0]; closed[rows, f[rows]] = True
    return closed.sum(1)

def run_form(f, sig, start, ndarts, rng):
    if f == 'hs': return highscore(sig, start, ndarts, rng)
    if f == '301': return x01(sig, start, ndarts, rng, 301)
    if f == '501': return x01(sig, start, ndarts, rng, 501)
    if f == '170': return x01(sig, start, ndarts, rng, 170, repeat=True)
    if f == 'atc': return around_clock(sig, start, ndarts, rng)
    if f == 'fox': return around_clock(sig, start, ndarts, rng, random_num=True)
    if f == 'cri':
        nums = list(range(20, 0, -1))
        return cricket(sig, start, ndarts, rng, nums)[0]
    if f == 'ttt': return tictactoe(sig, start, ndarts, rng)
    if f == 'dbl': return count_ring(sig, start, ndarts, rng, 'double')
    if f == 'trp': return count_ring(sig, start, ndarts, rng, 'triple')
    if f == 'blk': return count_ring(sig, start, ndarts, rng, 'black')
    if f == 'num': return own_number(sig, start, ndarts, rng)
    if f == 'sha': return shanghai(sig, start, ndarts, rng)
    if f == 'ctb': return close_board_smart(sig, start, ndarts, rng)
    raise ValueError(f)
