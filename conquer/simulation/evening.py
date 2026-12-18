import numpy as np
from games import *
from games import _CAL_S, _CAL_A

res = np.load('res.npz')
SETS = {'A': dict(S=(.75, .90), D=(.55, .70), T=(None, .60), B=(None, .50), s2=.33, s3=.14),
        'B': dict(S=(.60, .75), D=(.45, .60), T=(None, .50), B=(None, .40), s2=.25, s3=.10),
        'C': dict(S=(.50, .65), D=(.35, .50), T=(None, .40), B=(None, .30), s2=.20, s3=.07)}
VAL = {'S': 1, 'D': 2, 'T': 3, 'B': 4}
FORMS = {'hs': lambda s, st, nd, r: highscore(s, st, nd, r),
         'atc': lambda s, st, nd, r: around_clock(s, st, nd, r),
         'dbl': lambda s, st, nd, r: count_ring(s, st, nd, r, 'double'),
         'num': lambda s, st, nd, r: own_number(s, st, nd, r),
         'blk': lambda s, st, nd, r: count_ring(s, st, nd, r, 'black')}

def pick(x, qs):
    P = {t: (x >= t).mean() for t in np.unique(x) if t > 0}
    out, lo = [], 0
    for q in qs:
        c = [t for t in P if t > lo]
        t = min(c, key=lambda t: abs(P[t] - q)); out.append(t); lo = t
    return out

TH = {}
for sn, q in SETS.items():
    for f in FORMS:
        for mi, mode in enumerate(['solo', 'bund']):
            x = res[f'{mode}_35_{f}']
            for ring in 'SDTB':
                q1 = q[ring][mi]
                if q1 is None: continue
                TH[(sn, f, mode, ring)] = pick(x, [q1, q['s2'], q['s3']])

def stars(x, th):
    return (x >= th[0]).astype(int) + (x >= th[1]) + (x >= th[2])

def run(R=1500, T=12, seed=1, p_alliance=0.75):
    rng = np.random.default_rng(seed)
    sig = make_players(R * T, 4, 35, rng).reshape(R, T, 4)
    skill = np.interp(sig, _CAL_S, _CAL_A).mean(2)          # Team-Average
    pts = {s: np.zeros((R, T)) for s in SETS}
    three = {s: np.zeros((R, T)) for s in SETS}
    forms = list(FORMS)
    for rnd in range(2, 11):
        f = forms[rng.integers(len(forms))]
        if rnd == 2:
            ally = np.zeros((R, T), bool)
        else:
            ally = rng.random((R, T)) < p_alliance
        # Paare innerhalb des Abends bilden
        partner = -np.ones((R, T), int)
        for e in range(R):
            idx = np.where(ally[e])[0]; rng.shuffle(idx)
            if len(idx) % 2: ally[e, idx[-1]] = False; idx = idx[:-1]
            for a, b in zip(idx[::2], idx[1::2]): partner[e, a] = b; partner[e, b] = a
        # Einzelspiele
        se, stt = np.where(~ally)
        s_sig = sig[se, stt]
        out_s = FORMS[f](s_sig, rng.integers(0, 4, len(se)), 36, rng)
        ring_s = np.where(rng.random(len(se)) < 0.4, 'S', 'D')
        # Bündnisse (je Paar einmal)
        be, ba = np.where(ally & (partner > np.arange(T)))
        bb = partner[be, ba]
        b_sig = np.empty((len(be), 8))
        b_sig[:, 0::2] = sig[be, ba]; b_sig[:, 1::2] = sig[be, bb]
        out_b = FORMS[f](b_sig, rng.integers(0, 8, len(be)), 72, rng)
        ring_b = rng.choice(list('SDTB'), len(be), p=[.10, .30, .45, .15])
        for sn in SETS:
            for ring in 'SD':
                m = ring_s == ring
                st_ = stars(out_s[m], TH[(sn, f, 'solo', ring)])
                pts[sn][se[m], stt[m]] += st_ * VAL[ring]
                three[sn][se[m], stt[m]] += st_ == 3
            for ring in 'SDTB':
                m = ring_b == ring
                st_ = stars(out_b[m], TH[(sn, f, 'bund', ring)])
                for who in (ba[m], bb[m]):
                    pts[sn][be[m], who] += st_ * VAL[ring]
                    three[sn][be[m], who] += st_ == 3
    return skill, pts, three

if __name__ == '__main__':
    skill, pts, three = run()
    best = skill.argmax(1)
    for sn in SETS:
        P = pts[sn]
        srt = -np.sort(-P, axis=1)
        tie4 = (srt[:, 3] == srt[:, 4]).mean()
        rank_best = (P > P[np.arange(len(P)), best][:, None]).sum(1) + 1
        rs = np.mean([np.corrcoef(np.argsort(np.argsort(skill[e])), np.argsort(np.argsort(P[e])))[0, 1] for e in range(len(P))])
        print(f"Stufe {sn}: Punkte Ø {P.mean():.1f} | Platz1 {srt[:,0].mean():.1f} Platz4 {srt[:,3].mean():.1f} Platz12 {srt[:,11].mean():.1f}"
              f" | Gleichstand 4/5: {tie4*100:.0f}% | 3-Sterne je Team Ø {three[sn].mean():.2f}, Teams ohne 3★ {(three[sn]==0).mean()*100:.0f}%"
              f" | stärkstes Team Platz 1: {(rank_best==1).mean()*100:.0f}%, Top4: {(rank_best<=4).mean()*100:.0f}% | Rangkorr. Stärke {rs:.2f}")
