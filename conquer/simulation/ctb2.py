import numpy as np
from games import *
from board import AIM, POS
rng=np.random.default_rng(9)
# 1) Trefferwahrscheinlichkeit gezieltes Feld
for a in [30,35,40,45]:
    s=float(avg_to_sigma(a)); n=200000
    for kind,name,ring in [(OS,'außen',3),(IS,'innen',1)]:
        num,rg,_,_=throw(np.full(n,tid(kind,20)),np.full(n,s),rng)
        print(f"Spieler Ø{a} (σ {s:.0f}): Single {name} 20 getroffen {((num==20)&(rg==ring)).mean()*100:.0f}%")
# 2) bessere Strategie: Sektor mit beiden Feldern offen -> Mitte (r=103, zwischen innen/außen) 
AIM_MID=np.array([[103*np.cos(np.radians(90-18*i)),103*np.sin(np.radians(90-18*i))] for i in range(20)])
def ctb_smart(sig,start,nd,rng):
    n=sig.shape[0]; closed=np.zeros((n,40),bool)
    for d in range(nd):
        open_o=~closed[:,:20]; open_i=~closed[:,20:]
        both=open_o&open_i
        hasboth=both.any(1)
        i_both=np.argmax(both,1)
        i_o=np.argmax(open_o,1); i_i=np.argmax(open_i,1)
        use_o=open_o.any(1)
        # Ziel
        x=np.where(hasboth,AIM_MID[i_both,0],np.where(use_o,AIM[tid(OS,ORDER_ARR[i_o]),0],AIM[tid(IS,ORDER_ARR[i_i]),0]))
        y=np.where(hasboth,AIM_MID[i_both,1],np.where(use_o,AIM[tid(OS,ORDER_ARR[i_o]),1],AIM[tid(IS,ORDER_ARR[i_i]),1]))
        s=cur_sigma(sig,start,d)
        num,ring,_,idx=hit(x+rng.normal(0,1,n)*s,y+rng.normal(0,1,n)*s)
        f=np.where(ring==3,idx,np.where(ring==1,idx+20,-1))
        rows=np.where(f>=0)[0]; closed[rows,f[rows]]=True
    return closed.sum(1)
N=20000
for a in [30,35,40]:
    sig=make_players(N,8,a,rng); st=rng.integers(0,8,N)
    for nm,fn in [('alt',close_board),('neu',ctb_smart)]:
        c=fn(sig,st,72,rng)
        print(f"Saal Ø{a} Strategie {nm}: Ø {c.mean():.1f} Felder | ≥24 {(c>=24).mean()*100:.0f}% ≥28 {(c>=28).mean()*100:.0f}% ≥31 {(c>=31).mean()*100:.0f}% ≥34 {(c>=34).mean()*100:.0f}% ≥37 {(c>=37).mean()*100:.0f}% =40 {(c>=40).mean()*100:.1f}%")
