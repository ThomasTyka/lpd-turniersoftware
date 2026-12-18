import boardsim3 as b, json, numpy as np, sys
out={}
for name,T,kw in [('12_p0',12,dict(p_solo=0.0)),('12_p30',12,dict(p_solo=0.3)),('12_p60',12,dict(p_solo=0.6)),('12_p90',12,dict(p_solo=0.9)),
                  ('8_p30',8,dict(p_solo=0.3)),('6_p30',6,dict(p_solo=0.3))]:
    r,E=b.report(T,300,7,**kw); out[name]=r; print(name,r,flush=True)
# gemischt: 3 Einzelgänger-Teams
ps=np.array([0.9]*3+[0.2]*9)
r,E=b.report(12,300,9,p_solo_team=ps)
rank=np.array([[ (e['pts']>e['pts'][i]).sum()+1 for i in range(12)] for e in E])
r['rang_einzelgaenger']=round(rank[:,:3].mean(),2); r['rang_andere']=round(rank[:,3:].mean(),2)
r['top4_einzelgaenger']=round((rank[:,:3]<=4).mean()*100); r['top4_andere']=round((rank[:,3:]<=4).mean()*100)
out['12_mix']=r; print('mix',r)
json.dump(out,open('run3.json','w'),default=float,indent=1)
