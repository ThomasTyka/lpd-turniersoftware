import numpy as np, itertools
from games import *
N=3000
def fit(li, q):
    best=None
    P=[(li>=k).mean() for k in range(0,10)]
    for t in itertools.combinations(range(1,9),3):
        e=sum((P[t[i]]-q[i])**2 for i in range(3))
        if best is None or e<best[0]: best=(e,t,[round(P[x]*100) for x in t])
    return best
out=[]
for bits in range(512):
    L=[(bits>>i)&1 for i in range(9)]
    if L!=L[::-1] and False: pass
    rng=np.random.default_rng(1)
    sig=make_players(N,4,35,rng); st=rng.integers(0,4,N)
    li=tictactoe(sig,st,36,rng,types=L)
    f=fit(li,[0.75,0.33,0.14])
    out.append((f[0],L,f[1],f[2]))
out.sort(key=lambda x:x[0])
for o in out[:8]: print(o)
