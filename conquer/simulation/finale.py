import numpy as np, json
from games import *
PRIOR_MEAN, PRIOR_VAR, MEAS_VAR8 = 37.0, 4.4, 35.3
P_BULL=0.33   # Anteil Teams mit erobertem Bull (Simulation: ca. 1/3)
def halls(T, R, rng, M=None):
    if M is None: M=rng.uniform(26,47,R)
    sig=np.clip(rng.normal(M[:,None,None],5,(R,T,4)),18,65)
    sig=avg_to_sigma(sig).reshape(R*T,4)
    st=rng.integers(0,4,R*T)
    hs=highscore(sig,st,36,rng).reshape(R,T)
    meas=hs.sum(1)/(T*12)
    w=PRIOR_VAR/(PRIOR_VAR+MEAS_VAR8*8/T)
    cal=np.clip(np.round(w*meas+(1-w)*PRIOR_MEAN),28,45).astype(int)
    bonus=rng.random(R*T)<P_BULL
    nd=np.where(bonus,48,36)
    pts=np.zeros(R*T)
    for d in range(48):
        s=cur_sigma(sig,st,d)
        _,ring,_,_=throw(np.full(R*T,80),s,rng)
        pts+=np.where(d<nd,np.where(ring==6,2,np.where(ring==5,1,0)),0)
    return cal, pts.reshape(R,T).sum(1)
rng=np.random.default_rng(11)
out={}
for T in [6,8,12,16,20]:
    R=int(400000/T)
    cal,tot=halls(T,R,rng)
    tab={}
    for c in range(28,46):
        x=tot[cal==c]
        if len(x)<200: continue
        b,s,g=np.percentile(x,[5,33,67])
        tab[c]=(round(b/T,2),round(s/T,2),round(g/T,2),len(x))
    out[T]=tab
    print('Teams',T, {c:tab[c][:3] for c in (30,33,35,37,40,43) if c in tab}, flush=True)
json.dump({str(k):{str(c):v for c,v in t.items()} for k,t in out.items()},open('finale_tab.json','w'))
