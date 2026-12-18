import numpy as np
from board import *
rng=np.random.default_rng(1)
N=400000
for s in [15,20,25,30,35,40,45,50,55,60,70,80,90]:
    sig=np.full(N,float(s))
    _,ring,val,_=throw(np.full(N,tid(TR,20)),sig,rng)
    print(s, round(val.mean()*3,1))
