import numpy as np, json, boardsim as bs
from games import *
FT=json.load(open('finale_tab.json'))
def finale(e,T,rng):
    sig=e['sig']; st=rng.integers(0,4,T); nd=np.where(e['bull'],48,36); pts=np.zeros(T)
    for d in range(48):
        _,ring,_,_=throw(np.full(T,80),cur_sigma(sig,st,d),rng)
        pts+=np.where(d<nd,np.where(ring==6,2,np.where(ring==5,1,0)),0)
    tab=FT[str(T)]; m=str(int(np.clip(round(e['meas']),min(map(int,tab)),max(map(int,tab)))))
    b,s,g=tab[m]; tot=pts.sum()
    return 3 if tot>=g*T else 2 if tot>=s*T else 1 if tot>=b*T else 0
for T,R in [(8,300),(12,300),(16,200)]:
    rng=np.random.default_rng(100+T)
    E=[bs.evening(T,rng) for _ in range(R)]
    P=np.array([e['pts'] for e in E]); srt=-np.sort(-P,1)
    br=np.concatenate([e['bull_round'][e['bull']] for e in E])
    best=np.array([(e['pts']>e['pts'][e['team_avg'].argmax()]).sum()+1 for e in E])
    med=np.array([finale(e,T,rng) for e in E])
    succ={}
    for e in E:
        for k,v in e['succ'].items(): succ.setdefault(k,[0,0]); succ[k][0]+=v[0]; succ[k][1]+=v[1]
    print(f"\n== {T} Teams ==")
    print("Teams mit Bull Ø",round(np.mean([e['bull'].sum() for e in E]),1),"| erste Bull-Runde:",{r:round(float((br==r).sum()/R),2) for r in range(4,11)})
    print("Blockaden je Abend Ø",round(np.mean([e['stuck'] for e in E]),2))
    print("Punkte Platz1/4/5/letzter:",round(srt[:,0].mean(),1),round(srt[:,3].mean(),1),round(srt[:,4].mean(),1),round(srt[:,-1].mean(),1))
    print("Gleichstand 4/5:",round((srt[:,3]==srt[:,4]).mean()*100),"%  stärkstes Team Top4/Platz1:",round((best<=4).mean()*100),"%/",round((best==1).mean()*100),"%")
    print("Teams ohne 3 Sterne:",round(np.mean([(e['three']==0).mean() for e in E])*100),"%")
    print("Quoten:",{f"{k[0]} {k[1]}":round(v[0]/v[1]*100) for k,v in succ.items()})
    print("Anteile Spiele:",{f"{k[0]} {k[1]}":round(v[1]/sum(x[1] for x in succ.values())*100) for k,v in succ.items()})
    print("Finale: ohne Bronze",round((med==0).mean()*100),"% | Bronze+",round((med>=1).mean()*100),"% Silber+",round((med>=2).mean()*100),"% Gold",round((med==3).mean()*100),"%",flush=True)
