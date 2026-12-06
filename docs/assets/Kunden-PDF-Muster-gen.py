import random, base64, datetime
random.seed(11)
def b64(p): return 'data:image/png;base64,'+base64.b64encode(open(p,'rb').read()).decode()
LH,LD,KL,EMO=b64('lpd-hell.png'),b64('lpd-dunkel.png'),b64('kunde.png'),b64('emo-claim.png')
FIRST=['Jan','Sabine','Marco','Thomas','Melanie','Klaus','Petra','Oliver','Daniela','Stefan','Tanja','Frank','Nicole','Dirk','Katrin','Andrea','Michael','Sandra','Peter','Laura','Tobias','Anja','Christian','Julia','Sven','Paul','Markus','Jens','Alessandra','Monika','Uwe','Heike','Ralf','Birgit','Lars','Nina','Florian','Kerstin','Bernd','Lena','Timo','Carina','Holger','Svenja','Mario','Ute','Dennis','Silke']
LAST=['Hofmann','Wolf','Frank','Becker','Koch','Richter','Neumann','Krause','Schulz','Wagner','Weiß','Schröder','Braun','Zimmermann','Lange','Schmitt','Fischer','Meyer','Müller','Schäfer','Lehmann','Köhler','Krüger','Weber','Hartmann','Hoffmann','Schneider','Bauer','Ipiranga','Roth','Brandt','Vogel','Sommer','Jung','Otto','Keller','Berger','Graf','Kaiser','Fuchs','Peters','Busch','Arnold','Ernst','Frey','Haas','Simon','Pohl']
players=[]
for i in range(48):
    skill=random.uniform(0.75,1.25)
    games=[int(max(90,random.gauss(255*skill,55))) for _ in range(random.randint(2,11))]
    players.append(dict(name=f'{FIRST[i]} {LAST[i]}',games=games))
players[7]['games']=[int(max(90,random.gauss(275,55))) for _ in range(35)]
for p in players:
    s=sorted(p['games'],reverse=True); p['best']=s[:3]; p['total']=sum(s[:3])
players.sort(key=lambda p:-p['total'])
for i,p in enumerate(players): p['rank']=i+1
N=len(players); GAMES=sum(len(p['games']) for p in players); VISITS=GAMES*3
n180=7; FIN=16
top=players[:FIN]
# K.O.: 16 in 4 groups of 4 (1/5/9/13), top 2 weiter
groups=[[top[j] for j in range(g,16,4)] for g in range(4)]
def gscore(): return random.randint(190,420)
R16=[]
adv=[]
for gi,g in enumerate(groups):
    sc=[(p,gscore()) for p in g]; sc.sort(key=lambda x:-x[1]); R16.append((gi+1,sc)); adv+= [x[0] for x in sc[:2]]
adv.sort(key=lambda p:p['rank'])
def bo3(a,b):
    legs=[0,0]; detail=[]
    while max(legs)<2:
        x,y=random.randint(160,390),random.randint(160,390)
        if x==y: x+=1
        detail.append((x,y)); legs[0 if x>y else 1]+=1
    w=a if legs[0]>legs[1] else b
    return dict(a=a,b=b,legs=legs,detail=detail,w=w,l=b if w is a else a)
QF=[bo3(adv[j],adv[7-j]) for j in range(4)]
sw=sorted([m['w'] for m in QF],key=lambda p:p['rank'])
SF=[bo3(sw[0],sw[3]),bo3(sw[1],sw[2])]
P3=bo3(*sorted([m['l'] for m in SF],key=lambda p:p['rank']))
F=bo3(*sorted([m['w'] for m in SF],key=lambda p:p['rank']))
gold,silver,bronze=F['w'],F['l'],P3['w']
# records
rec180=[]
times=['17:42','18:05','18:31','19:02','19:20','19:47','21:12']
for k in range(n180):
    rec180.append((random.choice(players[:30])['name'],random.randint(1,12),times[k]))
maxgame=max(players,key=lambda p:max(p['games']))
CSS='''
@page{size:A4;margin:0}
*{box-sizing:border-box}
body{margin:0;font-family:Inter,Arial,sans-serif;color:#1a1d21;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.page{width:210mm;height:297mm;position:relative;overflow:hidden;page-break-after:always;padding:22mm 16mm 18mm}
.stripe{position:absolute;left:0;right:0;top:0;height:3mm;background:linear-gradient(90deg,#0b5a1e 0 33.3%,#f4ad00 33.3% 66.6%,#d0103a 66.6%)}
.hdr{position:absolute;top:8mm;left:16mm;right:16mm;display:flex;justify-content:space-between;align-items:center;font-size:8.5pt;color:#6b737c}
.hdr img{height:9mm}
.foot{position:absolute;bottom:7mm;left:16mm;right:16mm;display:flex;justify-content:space-between;align-items:center;font-size:8.5pt;padding-top:2.5mm;border-top:.6mm solid transparent;border-image:linear-gradient(90deg,#0b5a1e 0 33.3%,#f4ad00 33.3% 66.6%,#d0103a 66.6%) 1}
h1{font-family:Inter;font-weight:900;font-style:italic;text-transform:uppercase;font-size:26pt;margin:0 0 2mm;letter-spacing:-.01em}
h1 small{display:block;font-size:10pt;font-style:normal;font-weight:600;color:#b08a10;letter-spacing:.18em;margin-bottom:1mm}
.lead{font-size:10pt;color:#4a525b;margin:0 0 6mm}
table{border-collapse:collapse;width:100%;font-size:8.6pt}
th{font-size:7.5pt;text-transform:uppercase;letter-spacing:.06em;color:#6b737c;text-align:left;border-bottom:.5mm solid #c9960f;padding:1.4mm 1.5mm}
td{padding:1.1mm 1.5mm;border-bottom:.2mm solid #eceef0}
tr.fin td{background:#fdf6df}
tr.cut td{border-bottom:.9mm solid #d0103a}
tr.cutlbl td{padding:.4mm 1.5mm 1.2mm;border:none;color:#d0103a;font-size:7pt;font-weight:800;letter-spacing:.14em}
.num{text-align:right;font-variant-numeric:tabular-nums}
.g{color:#a87b00;font-weight:800}
.chip{display:inline-block;min-width:9mm;text-align:center;padding:.4mm 1mm;margin:0 .6mm .6mm 0;border-radius:1mm;background:#f1f3f5;font-variant-numeric:tabular-nums}
.chip.b{background:#f4c52d;color:#14110a;font-weight:800}
.card{border:.3mm solid #dfe3e7;border-radius:2.5mm;padding:2.5mm 3mm;background:#fff}
.k{font-size:7.5pt;text-transform:uppercase;letter-spacing:.08em;color:#6b737c}
.v{font-size:20pt;font-weight:900;font-style:italic}
'''
def frame(no,title,body,dark=False):
    if dark: return f'<section class="page" style="background:#07080b;color:#fff;padding:0">{body}</section>'
    return f'''<section class="page"><div class="stripe"></div><div class="hdr"><img src="{KL}" style="height:5.5mm"><span style="font-weight:600;color:#4a525b">Sommerfest Darts Night 2026 · Was für ein Abend!</span><img src="{LD}"></div>{body}
<div class="foot"><span style="display:flex;align-items:center;gap:2.5mm"><span style="display:inline-flex;gap:.8mm"><i style="width:2.2mm;height:2.2mm;border-radius:50%;background:#0b5a1e"></i><i style="width:2.2mm;height:2.2mm;border-radius:50%;background:#f4ad00"></i><i style="width:2.2mm;height:2.2mm;border-radius:50%;background:#d0103a"></i></span><b style="color:#1a1d21;font-weight:800">Let’s Play Darts</b><span style="color:#d0103a;font-style:italic;font-weight:700">Emotions for all</span><span style="color:#6b737c">· letsplaydarts.de</span></span><span style="min-width:9mm;height:6mm;padding:0 2mm;border-radius:1.5mm;background:#f4c52d;color:#14110a;font-weight:900;display:inline-flex;align-items:center;justify-content:center">{no}</span></div></section>'''
pages=[]
# 1 title
pod=lambda place,p,h,c1,c2,fz: f'<div style="width:52mm;display:flex;flex-direction:column;align-items:center;gap:2mm"><div style="font-weight:900;text-transform:uppercase;font-size:{fz}pt;color:{c1};text-align:center;line-height:1.1">{p["name"]}</div><div style="width:52mm;height:{h}mm;border-radius:2mm 2mm 0 0;background:linear-gradient(180deg,{c1},{c2});display:flex;justify-content:center;padding-top:3mm;font-size:34pt;font-weight:900;font-style:italic;color:rgba(0,0,0,.28)">{place}</div></div>'
title=f'''<div style="position:absolute;inset:0;background:radial-gradient(ellipse at 50% 78%,#2e2209 0%,#0b0a08 50%,#030405 100%)"></div>
<div class="stripe"></div>
<div style="position:relative;padding:20mm 16mm 0;display:flex;justify-content:center;gap:14mm;align-items:center"><div style="height:22mm;padding:0 6mm;border-radius:2mm;background:#fff;display:flex;align-items:center;justify-content:center"><img src="{KL}" style="height:9mm"></div><img src="{LH}" style="height:24mm"></div>
<div style="position:relative;text-align:center;margin-top:16mm">
<div style="font-size:24pt;font-weight:900;font-style:italic;color:#f4c52d;letter-spacing:.01em">Was für ein Abend!</div><img src="{EMO}" style="height:15mm;margin-top:1mm">
<div style="font-size:40pt;line-height:.95;font-weight:900;font-style:italic;text-transform:uppercase;margin-top:5mm;color:#eef1f4;text-shadow:0 .6mm 0 #8d939b">Sommerfest<br>Darts Night 2026</div>
<div style="font-size:11pt;color:#c9d1d9;margin-top:5mm">Reinshagen + Schröder · Freitag, 06. November 2026 · Köln, Halle 3</div></div>
<div style="position:absolute;left:0;right:0;bottom:46mm;display:flex;justify-content:center;align-items:flex-end;gap:2.5mm">
{pod(2,silver,42,'#e6e9ec','#7b828a',13)}{pod(1,gold,62,'#f7d55a','#a97c0c',16)}{pod(3,bronze,30,'#e0a773','#7a4a22',12)}</div>
<div style="position:absolute;left:0;right:0;bottom:22mm;text-align:center;font-size:10pt;color:#a3adb7">{N} Teilnehmer · {GAMES} Spiele · {n180}× 180 · Danke für einen großartigen Abend!</div>'''
pages.append(frame(1,'',title,True))
# 2 finals
def pl(p,win,extra=''): return f'<div style="display:flex;justify-content:space-between;gap:2mm;font-weight:{800 if win else 500};color:{"#7a5a00" if win else "#3a4048"}"><span>{"🏆 " if win else ""}{p["name"]} <span style="color:#9aa1a8;font-weight:500">#{p["rank"]}</span></span><span class="num">{extra}</span></div>'
def mcard(t,m,hl=False):
    a,b=m['a'],m['b']; la,lb=m['legs']; d=m['detail']
    if m['w'] is b: a,b,la,lb,d=b,a,lb,la,[(y,x) for x,y in d]
    det=' · '.join(f'{x}:{y}' for x,y in d)
    return f'<div class="card" style="{"border:.6mm solid #c9960f;background:#fffaf0" if hl else ""}"><div class="k" style="margin-bottom:1.2mm">{t}</div>{pl(a,True,la)}{pl(b,False,lb)}<div style="font-size:7pt;color:#8a929b;margin-top:1mm">Sätze: {det}</div></div>'
r16=''.join(f'<div class="card"><div class="k" style="margin-bottom:1.2mm">Round of 16 · Spiel {gi} · Board {4+gi}</div>'+''.join(pl(p,k<2,s) for k,(p,s) in enumerate(sc))+'</div>' for gi,sc in R16)
fin=f'''<h1><small>K.O.-PHASE</small>Der Weg zum Pokal</h1><p class="lead">Die besten {FIN} der Vorrunde. Round of 16 in Vierergruppen (die besten 2 kommen weiter), danach 1 gegen 1 im Best of 3, je Satz 5 Runden à 3 Darts.</p>
<div style="display:grid;grid-template-columns:1fr 1fr;gap:3mm">{r16}</div>
<div class="k" style="margin:5mm 0 2mm;color:#1a1d21;font-weight:800">Quarter-Final</div><div style="display:grid;grid-template-columns:1fr 1fr;gap:3mm">{"".join(mcard("Quarter-Final · Spiel "+str(i+1),m) for i,m in enumerate(QF))}</div>
<div class="k" style="margin:5mm 0 2mm;color:#1a1d21;font-weight:800">Semi-Final, 3rd Place &amp; Final</div><div style="display:grid;grid-template-columns:1fr 1fr;gap:3mm">{mcard("Semi-Final · Spiel 1",SF[0])}{mcard("Semi-Final · Spiel 2",SF[1])}{mcard("3rd Place",P3)}{mcard("FINAL",F,True)}</div>'''
pages.append(frame(2,'',fin))
# 3 records
tiles=[('Teilnehmer',N),('Spiele',GAMES),('Aufnahmen',f'{VISITS:,}'.replace(',','.')),('180er',n180),('Ø Spiel',int(sum(sum(p["games"]) for p in players)/GAMES)),('Boards',12)]
rows180=''.join(f'<tr><td>{i+1}.</td><td>{n}</td><td>Board {b}</td><td class="num">{t} Uhr</td></tr>' for i,(n,b,t) in enumerate(rec180))
recp=f'''<h1><small>REKORDE &amp; ZAHLEN</small>Die großen Momente</h1><p class="lead">Spielzeit 17:00–21:45 Uhr · Highscore, 3 Runden à 3 Darts, die besten 3 Spiele zählen.</p>
<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:3mm">{"".join(f'<div class="card"><div class="k">{k}</div><div class="v">{v}</div></div>' for k,v in tiles)}</div>
<div style="display:grid;grid-template-columns:1fr 1fr;gap:3mm;margin-top:5mm">
<div class="card" style="border:.6mm solid #c9960f;background:#fffaf0"><div class="k">Höchstes Ergebnis (ein Spiel)</div><div class="v">{max(maxgame["games"])} Punkte</div><div>{maxgame["name"]}</div></div>
<div class="card" style="border:.6mm solid #c9960f;background:#fffaf0"><div class="k">Höchster Wurf</div><div class="v">180 · {n180}×</div><div>zuerst: {rec180[0][0]} ({rec180[0][2]} Uhr)</div></div></div>
<div class="k" style="margin:6mm 0 2mm;color:#1a1d21;font-weight:800">Alle 180er</div>
<table><tr><th>#</th><th>Spieler</th><th>Board</th><th class="num">Uhrzeit</th></tr>{rows180}</table>'''
pages.append(frame(3,'',recp))
# 4 ranking
def rrow(p): return f'<tr class="{"fin" if p["rank"]<=FIN else ""} {"cut" if p["rank"]==FIN else ""}"><td class="num" style="width:9mm;font-weight:800">{p["rank"]}.</td><td>{p["name"]}</td><td class="num" style="font-weight:900">{p["total"]}</td><td class="num g">{" · ".join(map(str,p["best"]))}</td><td class="num" style="color:#6b737c">{len(p["games"])}</td></tr>'
PER=34
for ci in range(0,N,PER):
    rr=''.join(rrow(p)+('<tr class="cutlbl"><td></td><td colspan="4">▲ FINALLINIE – Plätze 1–%d spielen die K.O.-Runde</td></tr>'%FIN if p['rank']==FIN else '') for p in players[ci:ci+PER])
    head='<h1><small>RANGLISTE VORRUNDE</small>Alle Heldinnen und Helden</h1><p class="lead">Gewertet werden die besten 3 Spiele. Gelb hinterlegt: Finalplätze 1–%d, rote Linie = Finallinie.</p>'%FIN if ci==0 else '<h1><small>RANGLISTE VORRUNDE · FORTSETZUNG</small>Alle Heldinnen und Helden</h1>'
    pages.append(frame(len(pages)+1,'',head+'<table><tr><th class="num">Platz</th><th>Name</th><th class="num">Gesamt</th><th class="num">Beste 3</th><th class="num">Spiele</th></tr>'+rr+'</table>'))
# 5 all games
def chips(p):
    best=list(p['best']); out=''
    for g in p['games']:
        if g in best: best.remove(g); out+=f'<span class="chip b">{g}</span>'
        else: out+=f'<span class="chip">{g}</span>'
    return out
srt=sorted(players,key=lambda p:p['name'].split(' ')[-1]); CPL=10
chunks=[]; cur=[]; used=0; budget=26
for p in srt:
    ln=max(1,-(-len(p['games'])//CPL))
    if cur and used+ln>budget: chunks.append(cur); cur=[]; used=0; budget=30
    cur.append(p); used+=ln
if cur: chunks.append(cur)
for ci,ch in enumerate(chunks):
    ag=''.join(f'<tr><td class="num" style="width:9mm;font-weight:800;vertical-align:top">{p["rank"]}.</td><td style="width:42mm;white-space:nowrap;vertical-align:top">{p["name"]}<div style="font-size:6.5pt;color:#8a929b">{len(p["games"])} Spiele</div></td><td style="line-height:1.55">{chips(p)}</td></tr>' for p in ch)
    head='<h1><small>ALLE SPIELE ALLER SPIELER</small>Jeder Wurf zählt</h1><p class="lead">Alphabetisch nach Nachname, in Spielreihenfolge. <span class="chip b">Gold</span> = gewertete Spiele (beste 3). Viele Spiele laufen in mehreren Zeilen weiter.</p>' if ci==0 else '<h1><small>ALLE SPIELE ALLER SPIELER · FORTSETZUNG</small>Jeder Wurf zählt</h1>'
    pages.append(frame(len(pages)+1,'',head+'<table style="font-size:8pt;table-layout:fixed"><colgroup><col style="width:10mm"><col style="width:44mm"><col></colgroup><tr><th class="num">Platz</th><th>Name</th><th>Ergebnisse</th></tr>'+ag+'</table>'))
html=f'<!doctype html><html lang="de"><head><meta charset="utf-8"><title>Sommerfest Darts Night 2026 – Was für ein Abend!</title><style>{CSS}</style></head><body>{"".join(pages)}</body></html>'
open('bericht.html','w').write(html)
