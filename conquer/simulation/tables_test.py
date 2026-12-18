import numpy as np, json
import games
games._CAL_S=np.concatenate([[6,8,10,12],games._CAL_S]); games._CAL_A=np.concatenate([[118.8,102.3,88.4,77.5],games._CAL_A])
from games import *
_mp=games.make_players
def make_players(n,p,a,rng,sd=5.0):
    av=np.clip(rng.normal(a,sd,(n,p)),18,110); return games.avg_to_sigma(av)

NAMES={'hs':'Highscore','301':'301 Single Out','170':'170 Single Out','atc':'Around the Clock','fox':'Fuchsjagd',
'cri':'Cricket','ttt':'Tic-Tac-Toe','dbl':'Doppel treffen','trp':'Triple treffen','blk':'Schwarze Felder','num':'Feldnummer',
'501':'501 Single Out','sha':'Shanghai','ctb':'Close the Board'}
UNIT={'hs':'Punkte','301':'Check bis Aufnahme','501':'Check bis Aufnahme','170':'Checks','atc':'Treffer','fox':'Treffer',
'cri':'geschlossene Zahlen','ttt':'Linien','dbl':'Treffer','trp':'Treffer','blk':'Treffer','num':'Punkte','sha':'Shanghais','ctb':'Felder'}
SOLO=['hs','301','170','atc','fox','cri','ttt','dbl','trp','blk','num']
BUND=['hs','170','atc','fox','cri','ttt','dbl','trp','blk','num','501','sha','ctb']
Q={'solo':{'Single':.75,'Doppel':.55},'bund':{'Single':.90,'Doppel':.70,'Triple':.60,'Bull':.50}}
S2,S3=.33,.14
FIXED={('bund','sha'):[1,2,3]}
def metric(v,f,mx):
    return np.where(v>0,mx+1-v,0) if f in('301','501') else v
def pick(x,qs):
    P={t:(x>=t).mean() for t in np.unique(x) if t>0}; out=[];lo=0
    for q in qs:
        c=[t for t in P if t>lo]
        if not c: out.append(None); continue
        t=min(c,key=lambda t:abs(P[t]-q)); out.append(t); lo=t
    return out
N=10000
rows=[]
for avg in range(30,71):
  for mode,npl,nd,forms in [('solo',1,18,SOLO),('bund',2,36,BUND)]:
    rng=np.random.default_rng(1000*avg+npl)
    sig=make_players(N,npl,avg,rng); st=rng.integers(0,npl,N)
    mx=nd//3
    for f in forms:
      x=metric(run_form(f,sig,st,nd,rng),f,mx)
      for ring,q1 in Q[mode].items():
        if f=='sha' and ring!='Triple': continue
        if (mode,f) in FIXED: ts=FIXED[(mode,f)]
        elif f=='ctb': ts=None
        else: ts=pick(x,[q1,S2,S3])
        if f=='ctb':
          ts=pick(x,[q1,S2,S3])
        rates=[round(float((x>=t).mean())*100) if t else None for t in ts]
        disp=[(int(mx+1-t) if f in('301','501') else int(t)) if t else None for t in ts]
        rows.append(dict(avg=avg,mode=mode,form=NAMES[f],key=f,unit=UNIT[f],ring=ring,s1=disp[0],s2=disp[1],s3=disp[2],q1=rates[0],q2=rates[1],q3=rates[2]))
  pass
MAXV={'ttt':8,'ctb':40,'cri':20}
for r in rows:
    if r['key'] in MAXV and (r['s3'] is None or r['s2'] is None or r['s2']>=r['s3'] or r['s1']>=r['s2']):
        mx=MAXV[r['key']]
        r['s3']=mx
        r['s2']=min(r['s2'] if r['s2'] is not None else mx-1, mx-1)
        r['s1']=min(r['s1'], r['s2']-1)
        r['ceiling']=True
json.dump(rows,open('tables_test.json','w'),ensure_ascii=False)
