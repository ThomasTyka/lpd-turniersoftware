import numpy as np, time
from games import *
N=20000
res={}
for avg in [30,35,40]:
  for mode,npl,nd in [('solo',4,36),('bund',8,72)]:
    rng=np.random.default_rng(avg*10+npl)
    sig=make_players(N,npl,avg,rng)
    st=rng.integers(0,npl,N)
    k=f'{mode}_{avg}'
    t=time.time()
    res[k+'_hs']=highscore(sig,st,nd,rng)
    res[k+'_301']=x01(sig,st,nd,rng,301)
    res[k+'_170']=x01(sig,st,nd,rng,170,repeat=True)
    res[k+'_atc']=around_clock(sig,st,nd,rng)
    res[k+'_fox']=around_clock(sig,st,nd,rng,random_num=True)
    c,m=cricket(sig,st,nd,rng,list(range(20,9,-1)))
    res[k+'_cri']=c; res[k+'_crimarks']=m
    res[k+'_ttt']=tictactoe(sig,st,nd,rng)
    res[k+'_dbl']=count_ring(sig,st,nd,rng,'double')
    res[k+'_trp']=count_ring(sig,st,nd,rng,'triple')
    res[k+'_blk']=count_ring(sig,st,nd,rng,'black')
    res[k+'_num']=own_number(sig,st,nd,rng)
    if mode=='bund':
      res[k+'_501']=x01(sig,st,nd,rng,501)
      res[k+'_sha']=shanghai(sig,st,nd,rng)
      res[k+'_ctb']=close_board(sig,st,nd,rng)
    print(k, round(time.time()-t,1),'s', flush=True)
np.savez('res.npz',**res)
