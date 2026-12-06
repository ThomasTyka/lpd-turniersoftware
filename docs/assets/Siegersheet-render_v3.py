# LPD Siegersheet Leinwand (1920x1080, 10 s, 30 fps) – Stand v3, freigegeben 12.11.2026
# Aufruf: ORI=L|P (quer/hochkant) P3=1|0 (mit Spiel um Platz 3 / zwei Dritte) OUT=<ordner> python3 render.py <von> <bis>  (Frames), danach ffmpeg -framerate 30 -i frames/f%04d.png -c:v libx264 -crf 18 -pix_fmt yuv420p out.mp4
# Benötigt: Inter-Schrift, lpd-logo-hell.png, numpy, Pillow
import math, random, subprocess, os, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont
ORI=os.environ.get('ORI','L'); P3=os.environ.get('P3','1')=='1'; PORT=ORI=='P'
W,H=(1080,1920) if PORT else (1920,1080); FPS=30; T=10.0; N=int(T*FPS)
OUT=os.environ.get('OUT','/home/claude/ss/v2/frames'); os.makedirs(OUT,exist_ok=True)
FB="/usr/share/fonts/opentype/inter/Inter-ExtraBoldItalic.otf"
FR="/usr/share/fonts/opentype/inter/Inter-Bold.otf" if os.path.exists("/usr/share/fonts/opentype/inter/Inter-Bold.otf") else FB
random.seed(5); np.random.seed(5)
def clamp(x,a=0,b=1): return max(a,min(b,x))
def eo(x): x=clamp(x); return 1-(1-x)**3
def arr(im): return np.asarray(im.convert('RGB'),dtype=np.float32)/255.0
def blur(im,r): return im.filter(ImageFilter.GaussianBlur(r))
# ---------- static layers ----------
yy,xx=np.mgrid[0:H,0:W].astype(np.float32)
base=np.zeros((H,W,3),np.float32)
d=np.sqrt(((xx-W/2)/W)**2+((yy-H*0.8)/H)**2)
base+= (np.clip(1-d*1.6,0,1)**2)[...,None]*np.array([0.10,0.075,0.03],np.float32)
base+=0.012
# bokeh: 3 groups
bok=[]
for g in range(3):
    im=Image.new('RGB',(W//2,H//2),0); dr=ImageDraw.Draw(im)
    for i in range(16):
        x=random.uniform(0,W/2); y=random.uniform(0,H*(0.45 if PORT else 0.33))+ (random.uniform(0,H*0.12) if random.random()<.5 else 0)
        r=random.uniform(10,34); c=random.choice([(255,200,110),(255,225,160),(255,170,80),(240,240,255)])
        k=random.uniform(.25,.6); dr.ellipse([x-r,y-r,x+r,y+r],fill=tuple(int(v*k) for v in c))
    im=blur(im,3.5).resize((W,H),Image.BICUBIC); bok.append(arr(im)*0.34)
# podium geometry
bw=300 if PORT else 380; gap=12 if PORT else 14; totw=bw*3+gap*2; left=(W-totw)//2; base_y=1800 if PORT else 1015
hs={'1':760,'2':560,'3':420} if PORT else {'1':300,'2':210,'3':150}; xs={'2':left,'1':left+bw+gap,'3':left+2*(bw+gap)}
names={'1':'JAN HOFMANN','2':'SABINE WOLF','3':'MARCO FRANK' if P3 else 'MARCO FRANK\nTHOMAS BECKER'}
pal={'1':[(255,246,200),(247,214,98),(176,128,22),(232,186,60),(120,84,10)],
     '2':[(235,238,242),(196,201,207),(120,126,134),(178,184,190),(90,95,102)],
     '3':[(255,222,190),(214,150,95),(122,72,34),(190,124,72),(80,46,20)]}
def vgrad(w,h,stops):
    a=np.zeros((h,w,3),np.float32); ps=np.linspace(0,1,len(stops))
    q=np.linspace(0,1,h)
    for c in range(3): a[:,:,c]=np.interp(q,ps,[s[c]/255 for s in stops])[:,None]
    return a
def podium_layer(p):
    L=np.zeros((H,W,3),np.float32); A=np.zeros((H,W),np.float32)
    x=xs[p]; h=hs[p]; y=base_y-h
    g=vgrad(bw,h,pal[p][1:]); L[y:base_y,x:x+bw]=g*0.9; A[y:base_y,x:x+bw]=1
    L[y:y+4,x:x+bw]=np.array(pal[p][0])/255  # top highlight
    # number
    f=ImageFont.truetype(FB,150 if p=='1' else 120); m=Image.new('L',(W,H),0); ImageDraw.Draw(m).text((x+bw/2,y+18),p,font=f,anchor='mt',fill=255)
    mm=np.asarray(m,np.float32)/255; L=L*(1-mm[...,None]*0.45)
    return L,A
def text_mask(txt,size,font=FB,squeeze=0.86):
    f=ImageFont.truetype(font,size); l,t,r,b=f.getbbox(txt); m=Image.new('L',(r-l+20,b-t+20),0); ImageDraw.Draw(m).text((10-l,10-t),txt,font=f,fill=255)
    return m.resize((int(m.width*squeeze),m.height),Image.LANCZOS)
def name_layer(p,cy):
    ml=[text_mask(t,((60 if p=='1' else 44) if PORT else (64 if p=='1' else 50)) if '\n' not in names[p] else (36 if PORT else 40)) for t in names[p].split('\n')]
    m=Image.new('L',(max(x.width for x in ml),sum(x.height for x in ml)-8*(len(ml)-1)),0); yy0=0
    for x in ml: m.paste(x,((m.width-x.width)//2,yy0)); yy0+=x.height-8
    g=vgrad(m.width,m.height,pal[p][:4]+[pal[p][1]])
    L=np.zeros((H,W,3),np.float32); A=np.zeros((H,W),np.float32)
    cx=xs[p]+bw//2; x0=int(cx-m.width/2); y0=int(cy-m.height/2)
    a=np.asarray(m,np.float32)/255
    L[y0:y0+m.height,x0:x0+m.width]=g; A[y0:y0+m.height,x0:x0+m.width]=a
    sh=np.asarray(blur(Image.fromarray((A*255).astype(np.uint8)),8),np.float32)/255
    return L,A,sh
POD={p:podium_layer(p) for p in '123'}
NAM={p:name_layer(p, base_y-hs[p]-(48 if p=='1' else (68 if '\n' in names[p] else 42))) for p in '123'}
# trophy (drawn simple gold cup)
def trophy():
    im=Image.new('L',(W,H),0); d=ImageDraw.Draw(im); cx=xs['1']+bw//2; cy=base_y-hs['1']-150
    d.pieslice([cx-40,cy-70,cx+40,cy+10],0,180,fill=255); d.rectangle([cx-40,cy-70,cx+40,cy-30],fill=255)
    d.ellipse([cx-62,cy-62,cx-30,cy-22],outline=255,width=8); d.ellipse([cx+30,cy-62,cx+62,cy-22],outline=255,width=8)
    d.rectangle([cx-7,cy+8,cx+7,cy+34],fill=255); d.rectangle([cx-30,cy+34,cx+30,cy+46],fill=255)
    return np.asarray(im,np.float32)/255
TRO=trophy()
# spots: soft pool on podium top + faint haze column from above (heavily blurred, no hard edges)
def spot_layer(p,strong=1.0):
    im=Image.new('L',(W//4,H//4),0); d=ImageDraw.Draw(im); cx=(xs[p]+bw/2)/4; top=(base_y-hs[p])/4
    d.ellipse([cx-70,top-120,cx+70,top+30],fill=230)          # pool around names/top
    d.polygon([(cx-18,0),(cx+18,0),(cx+60,top),(cx-60,top)],fill=55)  # haze column
    im=blur(im,22).resize((W,H),Image.BICUBIC); a=np.asarray(im,np.float32)/255*strong
    return a
SPOT={p:spot_layer(p,1.15 if p=='1' else 1.0) for p in '123'}
WARM=np.array([1.0,0.88,0.66],np.float32)
# header
def header():
    L=np.zeros((H,W,3),np.float32); A=np.zeros((H,W),np.float32)
    im=Image.new('RGBA',(W,H),(0,0,0,0)); d=ImageDraw.Draw(im)
    LY=70 if PORT else 40; LH=120 if PORT else 110
    d.rounded_rectangle([W/2-400 if PORT else W/2-420,LY,W/2-40 if PORT else W/2-80,LY+LH],12,fill=(255,255,255,255))
    d.text((W/2-220 if PORT else W/2-250,LY+LH/2),'KUNDENLOGO',font=ImageFont.truetype(FR,24),anchor='mm',fill=(90,98,107,255))
    lg=Image.open('/home/claude/ko/project/lpd-logo-hell.png').convert('RGBA'); lg=lg.resize((int(lg.width*LH/lg.height),LH),Image.LANCZOS); im.alpha_composite(lg,(int(W/2+(40 if PORT else 80)),LY))
    a=np.asarray(im,np.float32)/255; L+=a[...,:3]*a[...,3:]; A=np.maximum(A,a[...,3])
    for txt,cy,sz in ([('SOMMERFEST',330,100),('DARTS NIGHT 2026',435,100)] if PORT else [('SOMMERFEST',225,96),('DARTS NIGHT 2026',318,96)]):
        m=text_mask(txt,sz); g=vgrad(m.width,m.height,[(255,255,255),(223,227,231),(141,147,155),(242,244,246),(169,175,182),(110,116,124)])
        x0=int(W/2-m.width/2); y0=int(cy-m.height/2); mm=np.asarray(m,np.float32)/255
        L[y0:y0+m.height,x0:x0+m.width]=L[y0:y0+m.height,x0:x0+m.width]*(1-mm[...,None])+g*mm[...,None]; A[y0:y0+m.height,x0:x0+m.width]=np.maximum(A[y0:y0+m.height,x0:x0+m.width],mm)
    m=text_mask('D I E   S I E G E R',30,FR,1.0); mm=np.asarray(m,np.float32)/255; x0=int(W/2-m.width/2); y0=520 if PORT else 385
    L[y0:y0+m.height,x0:x0+m.width]=L[y0:y0+m.height,x0:x0+m.width]*(1-mm[...,None])+np.array([.957,.773,.176])*mm[...,None]; A[y0:y0+m.height,x0:x0+m.width]=np.maximum(A[y0:y0+m.height,x0:x0+m.width],mm)
    return L,A
HDR=header()
FLOOR=np.zeros((H,W),np.float32); FLOOR[base_y:,:]=1

# ---------- timeline ----------
TS={'3':1.0,'2':2.5,'1':4.0}
# particles
foun=[]  # fountains
for side,ex in [(-1,left-40),(1,left+totw+40)]:
    for i in range(900):
        t0=TS['1']+0.9+random.uniform(0,3.0)
        ang=math.radians(90+side*random.uniform(-6,16)); v=random.uniform(1000,1400)
        foun.append((ex,base_y,t0,v*math.cos(ang),-v*math.sin(ang),random.uniform(.7,1.3)))
rain=[]
for i in range(700):
    t0=TS['1']+1.0+random.uniform(0,T-TS['1']-1.0); rain.append((random.uniform(0,W),t0,random.uniform(140,300),random.uniform(1.5,3.5),random.choice([(1,.9,.55),(1,.78,.2),(1,.96,.8),(.85,.6,.1)]),random.uniform(0,6.28)))
G=1500.0
def frame(i):
    t=i/FPS; img=base.copy()
    # bokeh pulse
    fade=eo(t/1.5)
    for k,b in enumerate(bok): img+=b*fade*(0.65+0.35*math.sin(t*0.9+k*2.1))
    # spot intensities
    S={p:eo((t-TS[p]-0.25)/0.7) for p in '123'}
    flick=1+0.03*math.sin(t*7.3)
    light=np.zeros((H,W),np.float32)
    for p in '123': light+=SPOT[p]*S[p]*flick
    # podiums grow from bottom, then get lit
    GR={}
    for p in '123':
        L,A=POD[p]; h=hs[p]; x=xs[p]; y0=base_y-h
        q=clamp((t-TS[p])/0.9); g=0 if q<=0 else (1+2.2*(q-1)**3+1.2*(q-1)**2) if q<1 else 1
        GR[p]=g; hh=int(h*min(g,1.04))
        if hh<=0: continue
        top=base_y-hh
        seg=L[y0:y0+min(hh,h),x:x+bw]
        if hh>h: seg=np.concatenate([seg[:1].repeat(hh-h,0),seg],0)
        lit=0.10+0.90*np.clip(light[top:base_y,x:x+bw]*1.2+S[p]*0.55,0,1.25)
        img[top:base_y,x:x+bw]=seg*lit[...,None]
    img+=light[...,None]*WARM*0.22
    # floor reflection of spots
    img+= (FLOOR*light*0.18)[...,None]*WARM
    # header
    ha=eo((t-0.2)/1.0); L,A=HDR; img=img*(1-A[...,None]*ha)+L*(A*ha)[...,None]
    # names
    for p in '123':
        na=eo((t-TS[p]-0.85)/0.6)
        if na<=0: continue
        L,A,sh=NAM[p]; dy=int((1-na)*30)
        A2=np.roll(A,dy,0)*na; L2=np.roll(L,dy,0); sh2=np.roll(sh,dy,0)*na
        col=np.array([1,.8,.3]) if p=='1' else np.array([.6,.6,.6])
        img+=sh2[...,None]*col*(0.55 if p=='1' else 0.25)
        # shine sweep
        if t>TS[p]+1.5:
            ph=((t-TS[p]-1.5)%4.0)/1.6
            cx=xs[p]-100+ph*(bw+200); band=np.clip(1-np.abs(xx-cx-(yy-base_y)*0.3)/40,0,1)
            L2=L2+band[...,None]*0.9
            img+=(np.asarray(blur(Image.fromarray((np.clip(A2*band,0,1)*255).astype(np.uint8)),10),np.float32)/255*0.9)[...,None]*np.array([1,.97,.9])
        img=img*(1-A2[...,None])+np.clip(L2,0,1.3)*A2[...,None]
    if t>TS['1']+0.9:
        ta=eo((t-TS['1']-0.9)/0.6); gl=np.asarray(blur(Image.fromarray((TRO*255).astype(np.uint8)),10),np.float32)/255
        img+=gl[...,None]*np.array([1,.8,.3])*0.6*ta*(0.8+0.2*math.sin(t*2.5)); img=img*(1-TRO[...,None]*ta)+np.array([.97,.8,.25])*(TRO*ta)[...,None]
    # flash
    if TS['1']+0.85<t<TS['1']+2.0:
        k=math.exp(-(t-TS['1']-0.85)*4); cx=xs['1']+bw/2; cy=base_y-hs['1']-100
        img+=(np.exp(-(((xx-cx)/500)**2+((yy-cy)/350)**2))*k*0.45)[...,None]*np.array([1,.95,.8])
    # particles on half-res canvas
    pc=Image.new('RGB',(W//2,H//2),0); dr=ImageDraw.Draw(pc)
    for (ex,ey,t0,vx,vy,b) in foun:
        a=t-t0
        if a<0 or a>1.3: continue
        x=ex+vx*a; y=ey+vy*a+0.5*G*a*a; xp=ex+vx*(a-0.03); yp=ey+vy*(a-0.03)+0.5*G*(a-0.03)**2
        life=1-a/1.3; c=tuple(int(255*v*life*b) for v in (1,.93,.75))
        dr.line([(xp/2,yp/2),(x/2,y/2)],fill=c,width=1)
    calm=1-0.7*clamp((t-(TS['1']+4.2))/2.0)
    for (x,t0,v,s,c,ph) in rain:
        a=t-t0
        if a<0: continue
        y=-20+v*a
        if y>H+20: continue
        xw=x+18*math.sin(a*2+ph); tw=0.6+0.4*math.sin(a*9+ph)
        cc=tuple(int(255*q*tw*calm) for q in c); r=s/2
        dr.ellipse([xw/2-r,y/2-r,xw/2+r,y/2+r],fill=cc)
    pa=arr(pc.resize((W,H),Image.BILINEAR)); pg=arr(blur(pc,4).resize((W,H),Image.BILINEAR))
    img+=pa*1.0+pg*1.6
    # fountain base glow
    if TS['1']+0.9<t<TS['1']+4.3:
        k=min(1,(t-TS['1']-0.9)*4)*min(1,(TS['1']+4.3-t)*2)
        for ex in (left-40,left+totw+40):
            img+=(np.exp(-(((xx-ex)/90)**2+((yy-base_y)/60)**2))*0.5*k)[...,None]*np.array([1,.9,.7])
    out=np.clip(img,0,1)
    Image.fromarray((out*255).astype(np.uint8)).save(f'{OUT}/f{i:04d}.png')
a,b=int(sys.argv[1]),int(sys.argv[2])
for i in range(a,b): frame(i)
