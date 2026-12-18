import numpy as np, json
from games import *
r=dict(np.load('res.npz'))
N=20000
for avg in [30,35,40]:
  for mode,npl,nd in [('solo',4,36),('bund',8,72)]:
    rng=np.random.default_rng(avg*3+npl)
    sig=make_players(N,npl,avg,rng); st=rng.integers(0,npl,N)
    li,ce=tictactoe(sig,st,nd,rng,return_cells=True)
    r[f'{mode}_{avg}_tttf']=ce
np.savez('res.npz',**r)

Q={'solo':{'Single ×1':[.75,.33,.14],'Doppel ×2':[.55,.33,.14]},
   'bund':{'Single ×1':[.90,.33,.14],'Doppel ×2':[.70,.33,.14],'Triple ×3':[.60,.33,.14],'Bull ×4':[.50,.33,.14]}}
FORMS=[('hs','Highscore','Punkte'),('301','301 Single Out','Check bis Aufnahme'),('170','170 Single Out','Checks'),
 ('atc','Around the Clock','Treffer'),('fox','Fuchsjagd','Treffer'),('cri','Cricket (20 abwärts)','geschl. Zahlen'),
 ('tttf','Tic-Tac-Toe (Felder)','Felder von 9'),('dbl','Doppel treffen','Treffer'),('trp','Triple treffen','Treffer'),
 ('blk','Schwarze Felder','Treffer'),('num','Feldnummer','Punkte'),('501','501 Single Out','Check bis Aufnahme'),
 ('sha','Shanghai','Shanghais'),('ctb','Close the Board','Felder von 40')]
def metric(v,form,mode):
    if form in ('301','501'):
        mx=12 if mode=='solo' else 24
        return np.where(v>0, mx+1-v, 0), mx
    return v, None
def pick(x,q):
    vals=np.unique(x); 
    P={t:(x>=t).mean() for t in vals if t>0}
    ts=[];lo=0
    for qi in q:
        cands=[t for t in P if t>lo]
        if not cands: ts.append(None); continue
        t=min(cands,key=lambda t:abs(P[t]-qi)); ts.append(t); lo=t
    return ts
out=[]
for f,name,unit in FORMS:
  for mode in ['solo','bund']:
    k=f'{mode}_35_{f}'
    if k not in r: continue
    x,mx=metric(r[k],f,mode)
    for ring,q in Q[mode].items():
      ts=pick(x,q)
      rates={}
      for avg in [30,35,40]:
        xa,_=metric(r[f'{mode}_{avg}_{f}'],f,mode)
        rates[avg]=[round(float((xa>=t).mean())*100) if t else None for t in ts]
      disp=[ (int(mx+1-t) if mx else (int(t) if t==int(t) else t)) if t else None for t in ts]
      out.append(dict(form=name,unit=unit,mode=mode,ring=ring,th=disp,r30=rates[30],r35=rates[35],r40=rates[40]))
json.dump(out,open('thresholds.json','w'),ensure_ascii=False,indent=0)
for o in out:
  print(f"{o['form']:22s} {o['mode']:4s} {o['ring']:10s} {str(o['th']):18s} Ø35 {o['r35']}  Ø30 {o['r30']}  Ø40 {o['r40']}")
