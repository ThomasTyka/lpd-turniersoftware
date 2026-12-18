"""Ganzer Abend LPD Conquer auf der Dartscheibe (Stufe A)."""
import numpy as np, json
from collections import defaultdict
from games import *
from games import _CAL_S, _CAL_A

TAB = {}
for r in json.load(open('/home/claude/tables_A.json')):
    TAB[(r['avg'], r['mode'], r['key'], r['ring'])] = (r['s1'], r['s2'], r['s3'])

SOLO_FORMS = ['hs', '301', '170', 'atc', 'fox', 'cri', 'ttt', 'dbl', 'trp', 'blk', 'num']
BUND_FORMS = ['hs', '170', 'atc', 'fox', 'cri', 'ttt', 'dbl', 'trp', 'blk', 'num', '501', 'sha', 'ctb']
# Felder: ring 0=Doppel,1=Single außen,2=Triple,3=Single innen; id=ring*20+sektor; 80=Bull
BULL = 80
RING_OF = np.array([i // 20 for i in range(80)] + [4])
CAP = np.array([1, 2, 1, 2])
VAL = np.array([2, 1, 3, 1, 6])
RNAME = ['Doppel', 'Single', 'Triple', 'Single', 'Bull']
ESTARS = {('solo', 'Single'): 1.22, ('solo', 'Doppel'): 1.02, ('bund', 'Single'): 1.37,
          ('bund', 'Doppel'): 1.17, ('bund', 'Triple'): 1.07, ('bund', 'Bull'): 0.97}
Q1 = {('solo', 'Single'): .75, ('solo', 'Doppel'): .55, ('bund', 'Single'): .90,
      ('bund', 'Doppel'): .70, ('bund', 'Triple'): .60, ('bund', 'Bull'): .50}
NB = [[] for _ in range(81)]
for r in range(4):
    for s in range(20):
        f = r * 20 + s
        NB[f] += [r * 20 + (s + 1) % 20, r * 20 + (s - 1) % 20]
        if r > 0: NB[f].append((r - 1) * 20 + s)
        if r < 3: NB[f].append((r + 1) * 20 + s)
        if r == 3: NB[f].append(BULL); NB[BULL].append(f)
PRIOR_MEAN, PRIOR_VAR, MEAS_VAR8 = 37.0, 4.4, 35.3

def stars_of(x, key, th):
    if key in ('301', '501'):
        return sum(int(t is not None and x > 0 and x <= t) for t in th)
    return sum(int(t is not None and x >= t) for t in th)

def evening(T, rng, hall_mean=None, p_pair=1.0, lam=0.7):
    M = rng.normal(37, 2.3) if hall_mean is None else hall_mean
    sig = make_players(T, 4, M, rng)
    true_avg = np.interp(sig, _CAL_S, _CAL_A).mean()
    # Runde 1: Highscore-Eintritt, Kalibrierung
    hs = highscore(sig, rng.integers(0, 4, T), 36, rng)
    meas = hs.sum() / (T * 12)
    mv = MEAS_VAR8 * 8 / T
    w = PRIOR_VAR / (PRIOR_VAR + mv)
    cal = int(np.clip(round(w * meas + (1 - w) * PRIOR_MEAN), 28, 45))
    # Spielfeld
    form = {}
    for f in range(80):
        form[f] = rng.choice(BUND_FORMS) if RING_OF[f] == 2 else rng.choice(SOLO_FORMS)
    form[BULL] = rng.choice([x for x in BUND_FORMS if x != 'sha'])
    cnt = np.zeros(81, int)
    owned = np.zeros((T, 81), bool)
    bull_done = np.zeros(T, bool)
    bull_round = np.full(T, 0)
    starts = [round(i * 20 / T) % 20 for i in range(T)]
    for t, s in enumerate(starts):
        owned[t, s] = True; cnt[s] = 1
    pts = np.zeros(T); three = np.zeros(T, int); stuck = 0; played = 0; succ = defaultdict(lambda: [0, 0])
    rot = rng.integers(0, 4, T)       # Wurfreihenfolge läuft weiter
    for rnd in range(2, 11):
        # Einheiten bilden
        order = list(rng.permutation(T)) if rnd == 2 else None
        units = []
        if rnd == 2:
            units = [(t,) for t in range(T)]
        else:
            perm = list(rng.permutation(T))
            pair_teams = [t for t in perm if rng.random() < p_pair]
            solo_teams = [t for t in perm if t not in pair_teams]
            if len(pair_teams) % 2: solo_teams.append(pair_teams.pop())
            units = [tuple(pair_teams[i:i + 2]) for i in range(0, len(pair_teams), 2)] + [(t,) for t in solo_teams]
        # Wahlreihenfolge wechselt jede Runde
        k = rnd % len(units); units = units[k:] + units[:k]
        reserved = np.zeros(81, int)
        tasks = []
        for u in units:
            mode = 'bund' if len(u) == 2 else 'solo'
            terr = owned[list(u)].any(0)
            def avail(f):
                if f == BULL:
                    return mode == 'bund' and not bull_done[list(u)].all() and reserved[BULL] == 0
                r = RING_OF[f]
                if owned[list(u), f].any(): return False
                if cnt[f] + reserved[f] >= CAP[r]: return False
                if mode == 'solo' and r == 2: return False
                if mode == 'bund' and form[f] == '301': return False
                return True
            cand = [f for f in range(81) if not terr[f] and any(terr[n] for n in NB[f]) and avail(f)]
            if not cand:
                stuck += 1; continue
            best, bs = None, -1
            for f in cand:
                rn = RNAME[RING_OF[f]]
                e = VAL[RING_OF[f]] * ESTARS[(mode, rn)]
                nxt = 0
                for n in NB[f]:
                    if not terr[n] and n != f and n not in cand and avail(n):
                        nxt = max(nxt, VAL[RING_OF[n]] * ESTARS[(mode if not (RING_OF[n] >= 2) else 'bund', RNAME[RING_OF[n]])])
                sc = e + lam * Q1[(mode, rn)] * nxt + rng.random() * 1e-3
                if sc > bs: best, bs = f, sc
            reserved[best] += 1
            tasks.append((u, mode, best))
        # spielen
        for u, mode, f in tasks:
            key = form[f]; rn = RNAME[RING_OF[f]]
            if mode == 'solo':
                s = sig[u[0]][None, :]; st = np.array([rot[u[0]]]); nd = 36
            else:
                s = np.empty((1, 8)); s[0, 0::2] = sig[u[0]]; s[0, 1::2] = sig[u[1]]; st = np.array([2 * rot[u[0]]]); nd = 72
            x = run_form(key, s, st, nd, rng)[0]
            th = TAB[(cal, mode, key, rn)]
            stv = stars_of(x, key, th)
            played += 1; succ[(mode, rn)][0] += stv >= 1; succ[(mode, rn)][1] += 1
            for t in u:
                rot[t] = (rot[t] + 12 if mode == 'solo' else rot[t] + 12) % 4
                pts[t] += stv * VAL[RING_OF[f]]
                three[t] += stv == 3
            if stv >= 1:
                if f == BULL:
                    for t in u:
                        if not bull_done[t]: bull_done[t] = True; bull_round[t] = rnd
                    owned[list(u), BULL] = True
                else:
                    cnt[f] += 1; owned[list(u), f] = True
    team_avg = np.interp(sig, _CAL_S, _CAL_A).mean(1)
    free = {RNAME[r] + ('' if r not in (1, 3) else (' außen' if r == 1 else ' innen')): int((CAP[r] - cnt[r * 20:(r + 1) * 20]).sum()) for r in range(4)}
    return dict(sig=sig, M=M, true=true_avg, meas=meas, cal=cal, pts=pts, three=three, stuck=stuck, played=played,
                bull=bull_done, bull_round=bull_round, team_avg=team_avg, free=free, succ=dict(succ))

def summary(T=12, R=300, seed=1, **kw):
    rng = np.random.default_rng(seed)
    E = [evening(T, rng, **kw) for _ in range(R)]
    P = np.array([e['pts'] for e in E]); srt = -np.sort(-P, 1)
    br = np.concatenate([e['bull_round'][e['bull']] for e in E])
    best_rank = np.array([(e['pts'] > e['pts'][e['team_avg'].argmax()]).sum() + 1 for e in E])
    succ = defaultdict(lambda: [0, 0])
    for e in E:
        for k, v in e['succ'].items(): succ[k][0] += v[0]; succ[k][1] += v[1]
    out = dict(
        T=T,
        kal_fehler=np.mean([abs(e['cal'] - e['true']) for e in E]),
        bull_teams=np.mean([e['bull'].sum() for e in E]),
        bull_round_hist={int(r): round(float((br == r).sum() / len(E)), 2) for r in range(2, 11)},
        stuck=np.mean([e['stuck'] for e in E]),
        stuck_any=np.mean([e['stuck'] > 0 for e in E]),
        p1=srt[:, 0].mean(), p4=srt[:, 3].mean(), p5=srt[:, 4].mean(), plast=srt[:, -1].mean(),
        tie45=(srt[:, 3] == srt[:, 4]).mean() if T > 4 else None,
        three_team=np.mean([e['three'].mean() for e in E]),
        no_three=np.mean([(e['three'] == 0).mean() for e in E]),
        best_top4=(best_rank <= 4).mean(), best_1=(best_rank == 1).mean(),
        free={k: np.mean([e['free'][k] for e in E]) for k in E[0]['free']},
        quoten={f"{k[0]} {k[1]}": round(v[0] / v[1] * 100) for k, v in succ.items()},
        anteile={f"{k[0]} {k[1]}": round(v[1] / sum(x[1] for x in succ.values()) * 100) for k, v in succ.items()})
    return out

if __name__ == '__main__':
    import sys, pprint
    for T in [8, 12, 16]:
        pprint.pprint(summary(T=T, R=200 if T > 12 else 300), width=140)
