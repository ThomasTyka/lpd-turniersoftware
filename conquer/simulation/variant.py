import boardsim as bs, pprint
# Variante: im Triple-Ring keine seitliche Nachbarschaft (nur nach innen/außen)
for r in [2]:
    for s in range(20):
        f=r*20+s
        bs.NB[f]=[n for n in bs.NB[f] if not (bs.RING_OF[n]==2)]
out=bs.summary(T=12,R=150,seed=3)
for k in ['anteile','bull_teams','bull_round_hist','free','quoten','p1','p4','p5','plast','tie45','best_top4','no_three','stuck']:
    print(k,out[k])
