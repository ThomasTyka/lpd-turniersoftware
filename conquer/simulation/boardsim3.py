"""LPD Conquer – Abend-Simulation mit freiwilligen Bündnissen (Stand 15.12.2026).
Regeln: R1 Highscore-Eintritt (Kalibrierung), R2 solo, R3–10 Feldwahl in wechselnder Reihenfolge;
auf Doppel/Single wählt das Team allein oder Bündnis, Triple und Bull immer Bündnis.
Partner wird aus den Teams gelost, die in dieser Runde noch nichts haben (eingeladenes Team wählt nicht selbst).
Ringverteilung: D/S = Formen für allein und Bündnis, 301 nur D/S außen und nur allein; Triple = alle Bündnisformen; Bull = 501.
Bull: ab 1 Stern erobert, Wiederholung erlaubt; Partner nur Teams ohne erobertes Bull; ein Bull-Spiel pro Runde.
"""
import numpy as np, json
from collections import defaultdict
from games import *
from games import _CAL_S, _CAL_A
import boardsim as bs

TAB = bs.TAB
DS_FORMS = ['hs', '170', 'atc', 'fox', 'cri', 'ttt', 'dbl', 'trp', 'blk', 'num']
TR_FORMS = DS_FORMS + ['501', 'sha', 'ctb']
BULL, RING_OF, CAP, VAL, RNAME, NB = bs.BULL, bs.RING_OF, bs.CAP, bs.VAL, bs.RNAME, bs.NB
ESTARS, Q1 = bs.ESTARS, bs.Q1
FT = json.load(open('/home/claude/finale_tab.json'))


def make_board(rng):
    form = {}
    for f in range(80):
        r = RING_OF[f]
        pool = TR_FORMS if r == 2 else DS_FORMS + (['301'] if r in (0, 1) else [])
        bad = {form[n] for n in NB[f] if n in form}
        ok = [x for x in pool if x not in bad]
        form[f] = rng.choice(ok if ok else pool)
    form[BULL] = '501'
    return form


def evening(T, rng, p_solo=0.3, p_solo_team=None, lam=0.5, fair_order=False):
    """p_solo: Wahrscheinlichkeit, dass ein Team (wenn möglich) lieber allein spielt.
    p_solo_team: optional Array je Team."""
    ps = np.full(T, p_solo) if p_solo_team is None else np.asarray(p_solo_team)
    M = rng.normal(37, 2.3)
    sig = make_players(T, 4, M, rng)
    hs = highscore(sig, rng.integers(0, 4, T), 36, rng)
    meas = hs.sum() / (T * 12)
    w = bs.PRIOR_VAR / (bs.PRIOR_VAR + bs.MEAS_VAR8 * 8 / T)
    cal = int(np.clip(round(w * meas + (1 - w) * bs.PRIOR_MEAN), 28, 45))
    form = make_board(rng)
    cnt = np.zeros(81, int); owned = np.zeros((T, 81), bool)
    bull_done = np.zeros(T, bool); bull_round = np.zeros(T, int); bull_tries = 0
    for t in range(T):
        s = round(t * 20 / T) % 20; owned[t, s] = True; cnt[s] = 1
    pts = np.zeros(T); three = np.zeros(T, int)
    streak = np.zeros(T, int); chose = np.zeros(T, int); invited = np.zeros(T, int); solo_games = np.zeros(T, int)
    stuck = 0; forced_solo = 0; boards_max = 0
    succ = defaultdict(lambda: [0, 0]); rot = rng.integers(0, 4, T)
    base = rng.permutation(T)
    for rnd in range(2, 11):
        k = rnd % T; order = list(base[k:]) + list(base[:k])
        if fair_order:
            # zuerst wer zuletzt eingeladen war, dann wer bisher am seltensten selbst gewählt hat
            order = sorted(range(T), key=lambda t: (-int(streak[t] > 0), chose[t], rng.random()))
        assigned = np.zeros(T, bool); reserved = np.zeros(81, int); tasks = []
        for t in order:
            if assigned[t]:
                continue
            assigned[t] = True; chose[t] += 1
            free = [u for u in range(T) if not assigned[u]]
            free_nb = [u for u in free if not bull_done[u]]
            terr = owned[t]
            opts = []  # (score, field, mode)
            for f in range(81):
                if terr[f] or not any(terr[n] for n in NB[f]):
                    continue
                r = RING_OF[f]
                if f == BULL:
                    if rnd == 2 or bull_done[t] or reserved[BULL] or not free_nb:
                        continue
                    modes = ['bund']
                else:
                    if cnt[f] + reserved[f] >= CAP[r]:
                        continue
                    modes = []
                    if r != 2: modes.append('solo')
                    if rnd > 2 and free and form[f] != '301' and r in (0, 1, 2, 3): modes.append('bund')
                    if r == 2 and 'bund' not in modes: modes = []
                for m in modes:
                    rn = RNAME[r]
                    e = VAL[r] * ESTARS[(m, rn)]
                    nxt = 0
                    for n in NB[f]:
                        rn_ = RING_OF[n]
                        if terr[n] or n == f: continue
                        if rn_ == 4:
                            if not bull_done[t]: nxt = max(nxt, VAL[4] * ESTARS[('bund', 'Bull')])
                        elif cnt[n] < CAP[rn_]:
                            nxt = max(nxt, VAL[rn_] * ESTARS[('solo' if rn_ != 2 else 'bund', RNAME[rn_])])
                    opts.append((e + lam * Q1[(m, rn)] * nxt + rng.random() * 1e-3, f, m))
            if not opts:
                stuck += 1; continue
            solo_opts = [o for o in opts if o[2] == 'solo']
            if solo_opts and rng.random() < ps[t]:
                _, f, m = max(solo_opts)
            else:
                _, f, m = max(opts)
            if m == 'solo' and rnd > 2 and not free and any(o[2] == 'bund' for o in opts):
                forced_solo += 1
            if m == 'bund':
                pool = free_nb if f == BULL else free
                ok = [u for u in pool if streak[u] < 2]
                pool = ok if ok else pool
                p = pool[rng.integers(len(pool))]
                assigned[p] = True; invited[p] += 1
                u = (t, p)
            else:
                u = (t,)
            reserved[f] += 1
            tasks.append((u, m, f))
        inv_now = {x[0][1] for x in tasks if x[1] == 'bund'}
        for t in range(T): streak[t] = streak[t] + 1 if t in inv_now else 0
        nb = sum(1 for x in tasks if x[1] == 'bund'); ns = len(tasks) - nb
        boards_max = max(boards_max, nb + (ns + 1) // 2)
        for u, m, f in tasks:
            key = form[f]; rn = RNAME[RING_OF[f]]
            if m == 'solo':
                s = sig[u[0]][None, :]; st = np.array([rot[u[0]]]); nd = 36; solo_games[u[0]] += 1
            else:
                s = np.empty((1, 8)); s[0, 0::2] = sig[u[0]]; s[0, 1::2] = sig[u[1]]; st = np.array([2 * rot[u[0]]]); nd = 72
            x = run_form(key, s, st, nd, rng)[0]
            stv = bs.stars_of(x, key, TAB[(cal, m, key, rn)])
            succ[(m, rn)][0] += stv >= 1; succ[(m, rn)][1] += 1
            if f == BULL: bull_tries += 1
            for t in u:
                pts[t] += stv * VAL[RING_OF[f]]; three[t] += stv == 3
            if stv >= 1:
                if f == BULL:
                    for t in u:
                        if not bull_done[t]: bull_done[t] = True; bull_round[t] = rnd
                    owned[list(u), BULL] = True
                else:
                    cnt[f] += 1; owned[list(u), f] = True
    team_avg = np.interp(sig, _CAL_S, _CAL_A).mean(1)
    return dict(sig=sig, meas=meas, pts=pts, three=three, stuck=stuck, forced_solo=forced_solo, bull=bull_done,
                bull_round=bull_round, bull_tries=bull_tries, team_avg=team_avg, chose=chose, invited=invited,
                solo_games=solo_games, boards_max=boards_max, succ=dict(succ))


def finale(e, T, rng):
    sig = e['sig']; st = rng.integers(0, 4, T); nd = np.where(e['bull'], 48, 36); p = np.zeros(T)
    for d in range(48):
        _, ring, _, _ = throw(np.full(T, 80), cur_sigma(sig, st, d), rng)
        p += np.where(d < nd, np.where(ring == 6, 2, np.where(ring == 5, 1, 0)), 0)
    tab = FT[str(T)]; m = str(int(np.clip(round(e['meas']), min(map(int, tab)), max(map(int, tab)))))
    b, s, g = tab[m]; tot = p.sum()
    return 3 if tot >= g * T else 2 if tot >= s * T else 1 if tot >= b * T else 0


def report(T, R, seed, **kw):
    rng = np.random.default_rng(seed)
    E = [evening(T, rng, **kw) for _ in range(R)]
    P = np.array([e['pts'] for e in E]); srt = -np.sort(-P, 1)
    best = np.array([(e['pts'] > e['pts'][e['team_avg'].argmax()]).sum() + 1 for e in E])
    med = np.array([finale(e, T, rng) for e in E])
    succ = defaultdict(lambda: [0, 0])
    for e in E:
        for k, v in e['succ'].items(): succ[k][0] += v[0]; succ[k][1] += v[1]
    games = sum(v[1] for v in succ.values())
    bund = sum(v[1] for k, v in succ.items() if k[0] == 'bund')
    inv = np.concatenate([e['invited'] for e in E]); ch = np.concatenate([e['chose'] for e in E])
    return dict(
        bund_anteil=round(bund / games * 100), bull_teams=round(np.mean([e['bull'].sum() for e in E]), 1),
        bull_tries=round(np.mean([e['bull_tries'] for e in E]), 1),
        stuck=round(np.mean([e['stuck'] for e in E]), 2), forced=round(np.mean([e['forced_solo'] for e in E]), 2),
        boards_max=max(e['boards_max'] for e in E),
        p1=round(srt[:, 0].mean(), 1), p4=round(srt[:, 3].mean(), 1), p5=round(srt[:, 4].mean(), 1), plast=round(srt[:, -1].mean(), 1),
        tie45=round((srt[:, 3] == srt[:, 4]).mean() * 100), best4=round((best <= 4).mean() * 100), best1=round((best == 1).mean() * 100),
        no3=round(np.mean([(e['three'] == 0).mean() for e in E]) * 100),
        eingeladen_mittel=round(inv.mean(), 1), eingeladen_max=int(inv.max()), nie_eingeladen=round((inv == 0).mean() * 100),
        selbst_gewaehlt_min=int(ch.min()),
        finale=dict(bronze=round((med >= 1).mean() * 100), silber=round((med >= 2).mean() * 100), gold=round((med == 3).mean() * 100)),
        quoten={f"{k[0]} {k[1]}": round(v[0] / v[1] * 100) for k, v in sorted(succ.items())}), E
