import boardsim as bs, numpy as np, sys
variants=[('Bull ×4 (heute)',4,1),('Bull ×5',5,1),('Bull ×6',6,1),('Bull ×8',8,1),('Bull ×6, innen ×2',6,2)]
for name,bv,iv in variants:
    bs.VAL[:]=np.array([2,1,3,iv,bv])
    o=bs.summary(T=12,R=150,seed=7)
    print(f"{name:20s} Bull-Teams {o['bull_teams']:.1f}/12 | Anteil Bull-Spiele {o['anteile'].get('bund Bull',0)}% innen-frei {o['free']['Single innen']:.0f}/40 | P1 {o['p1']:.0f} P4 {o['p4']:.1f} P5 {o['p5']:.1f} Letzter {o['plast']:.0f} | Gleichst. 4/5 {o['tie45']*100:.0f}% | Stärkstes Top4 {o['best_top4']*100:.0f}%", flush=True)
