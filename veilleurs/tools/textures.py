"""Matières du jeu, générées par calcul (aucune image externe).
Pour chaque matière : NOM.jpg (couleur) et NOM_n.jpg (R,V = relief, B = rugosité). Toutes se répètent sans raccord."""
import numpy as np, sys, os
from PIL import Image, ImageDraw, ImageFilter
from numpy.fft import fft2, ifft2, fftfreq
OUT=os.path.join(os.path.dirname(__file__),'..','tex')
N=1024
rng=np.random.default_rng(307)
yy,xx=np.mgrid[0:N,0:N]/N

def perlin(fx,fy,seed):
    r=np.random.default_rng(seed); a=r.random((fy,fx))*2*np.pi
    gx,gy=np.cos(a),np.sin(a)
    X=xx*fx; Y=yy*fy; x0=X.astype(int); y0=Y.astype(int); dx=X-x0; dy=Y-y0
    def g(ix,iy,ddx,ddy): return gx[iy%fy,ix%fx]*ddx+gy[iy%fy,ix%fx]*ddy
    f=lambda t:t*t*t*(t*(t*6-15)+10)
    u,v=f(dx),f(dy)
    a0=g(x0,y0,dx,dy)*(1-u)+g(x0+1,y0,dx-1,dy)*u
    a1=g(x0,y0+1,dx,dy-1)*(1-u)+g(x0+1,y0+1,dx-1,dy-1)*u
    return (a0*(1-v)+a1*v)*1.5
def fbm(f=4,o=6,seed=1,fy=None,g=.5):
    s=0;a=1;fy=fy or f
    t=0
    for i in range(o):
        if f*2**i>N//2 or fy*2**i>N//2: break
        s=s+a*perlin(f*2**i,fy*2**i,seed*31+i); t+=a; a*=g
    return s/t*1.6
def n01(a): return (a-a.min())/(a.max()-a.min()+1e-9)
def ss(a,b,x): t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
def blur(a,s):
    k=np.exp(-2*(np.pi*s)**2*(fftfreq(N)[:,None]**2+fftfreq(N)[None]**2)); return np.real(ifft2(fft2(a)*k))
def warp(a,dx,dy):
    X=((xx*N+dx*N)%N).astype(int)%N; Y=((yy*N+dy*N)%N).astype(int)%N; return a[Y,X]
def worley(n,seed,k=2):
    r=np.random.default_rng(seed); p=r.random((n,2)); idr=r.random(n)
    d=np.full((k,N,N),9.); idx=np.zeros((N,N))
    for i,(px,py) in enumerate(p):
        ex=np.abs(xx-px); ex=np.minimum(ex,1-ex); ey=np.abs(yy-py); ey=np.minimum(ey,1-ey)
        e=np.sqrt(ex*ex+ey*ey)
        c=e<d[0]; idx=np.where(c,idr[i],idx)
        d1=np.where(c,d[0],np.minimum(d[1],e)); d[0]=np.where(c,e,d[0]); d[1]=d1
    return d[0],d[1],idx
def cracks(seed,f=5,w=.012,dens=.5):
    a=fbm(f,5,seed); b=fbm(3,3,seed+77)
    return ss(w,0,np.abs(a))*ss(.0,.35,b+dens-.5)
def col(*c): return np.array(c,float)[None,None]/255
def mix(a,b,t): t=t[...,None] if np.ndim(t)==2 else t; return a*(1-t)+b*t
def save(name,rgb,h,rough,k=6.,q=88,size=N):
    rgb=np.clip(rgb,0,1)
    gx=(np.roll(h,-1,1)-np.roll(h,1,1))*k*N/256; gy=(np.roll(h,-1,0)-np.roll(h,1,0))*k*N/256
    l=np.sqrt(gx*gx+gy*gy+1)
    nn=np.stack([-gx/l*.5+.5, gy/l*.5+.5, np.clip(rough*np.ones((N,N)),0,1)],-1)
    a=Image.fromarray((rgb*255).astype('uint8')); b=Image.fromarray((nn*255).astype('uint8'))
    if size!=N: a=a.resize((size,size),Image.LANCZOS); b=b.resize((size,size),Image.LANCZOS)
    a.save(f'{OUT}/{name}.jpg',quality=q); b.save(f'{OUT}/{name}_n.jpg',quality=90,subsampling=0)
    print(name,flush=True)
def woodgrain(seed,fx=3,fy=40):
    # fil du bois le long de x
    w=fbm(2,4,seed+5,8)*.05; g=fbm(fx,6,seed,fy,.6); g=warp(g,0,w)
    rings=np.sin((yy*18+fbm(2,3,seed+9,3)*1.3)*2*np.pi)*.5+.5
    pores=ss(.35,.8,fbm(8,4,seed+3,128,.8))
    return n01(g)*.6+rings*.25, pores

def planks(name,rows,cols,base,dark,seed,gap=.004,wear=.5,rough=.55,size=N,var=.35):
    g,p=woodgrain(seed); r=np.random.default_rng(seed)
    row=(yy*rows).astype(int)%rows; off=r.random(rows)
    xs=(xx*cols+off[row]*1)%cols; c=xs.astype(int)%cols; fr=xs-xs.astype(int); fry=yy*rows-(yy*rows).astype(int)
    tone=r.random((rows,cols))[row,c]; sx=r.random((rows,cols))[row,c]; sy=r.random((rows,cols))[row,c]
    X=((xx+sx)*N).astype(int)%N; Y=((yy+sy)*N).astype(int)%N
    g=g[Y,X]; p=p[Y,X]
    ey=np.minimum(fry,1-fry)/rows; ex=np.minimum(fr,1-fr)/cols
    e=np.minimum(ex,ey); joint=ss(gap,gap*.25,e) if gap else e*0; bev=ss(gap*3,gap,e) if gap else e*0
    dirt=n01(fbm(4,6,seed+20)); 
    rgb=mix(col(*dark),col(*base),np.clip(g*.9+tone*var-.05,0,1)); rgb=rgb*(1-p*.35)[...,None]*(1-joint*.88)[...,None]
    rgb=rgb*(1-.45*wear*ss(.45,.8,dirt))[...,None]
    scr=ss(.5,.9,fbm(60,3,seed+30,6))*.12*wear; rgb=rgb+scr[...,None]*col(150,130,110)
    h=g*.05-p*.04-bev*.12-joint*.3+tone*.05
    save(name,rgb,h,rough+.25*dirt*wear-.12*(1-p)*.5+joint*.3,5,size=size)

def parquet():
    # point de Hongrie simplifié : bâtons croisés
    seed=11; g,p=woodgrain(seed); gT=g.T; pT=p.T; r=np.random.default_rng(seed); n=8; m=4
    U=xx*n; V=yy*n; cx=U.astype(int); cy=V.astype(int); ori=(cx+cy)%2
    fu=U-cx; fv=V-cy
    k=np.where(ori==0,(fv*m).astype(int),(fu*m).astype(int)); fk=np.where(ori==0,fv*m,fu*m)-k
    t=r.random((n,n,m)); tone=t[cy%n,cx%n,k%m]; s=r.random((n,n,m,2)); sx=s[cy%n,cx%n,k%m,0]; sy=s[cy%n,cx%n,k%m,1]
    X=((xx+sx)*N).astype(int)%N; Y=((yy+sy)*N).astype(int)%N
    G=np.where(ori==0,g[Y,X],gT[Y,X]); P=np.where(ori==0,p[Y,X],pT[Y,X])
    e=np.minimum(np.minimum(fk,1-fk)/m,np.minimum(np.where(ori==0,fu,fv),1-np.where(ori==0,fu,fv)))/n
    joint=ss(.0022,.0006,e); dirt=n01(fbm(3,6,40))
    rgb=mix(col(46,27,16),col(128,82,48),np.clip(G*.85+tone*.45-.1,0,1))*(1-P*.3)[...,None]*(1-joint*.85)[...,None]
    rgb*= (1-.5*ss(.45,.8,dirt))[...,None]
    save('parquet',rgb,G*.04-P*.03-joint*.3+tone*.08,.34+.4*ss(.35,.75,dirt)+joint*.3,4.5)

def damask():
    # papier peint à ramages, délavé, taché, décollé par endroits
    im=Image.new('L',(N*2,N*2),0); d=ImageDraw.Draw(im); S=N*2//2
    def petal(cx,cy,an,l,w,f=255):
        pts=[]
        for t in np.linspace(0,1,24): pts.append((l*t, w*np.sin(np.pi*t**.75)))
        pts=pts+[(x,-y) for x,y in pts[::-1]]
        d.polygon([(cx+x*np.cos(an)-y*np.sin(an),cy+x*np.sin(an)+y*np.cos(an)) for x,y in pts],fill=f)
    def scroll(cx,cy,sg,s,r0,turn,a0,f=255):
        for t in np.linspace(0,1,120):
            an=a0+turn*t; r=r0*(1-t*.86); x=cx+sg*(r0*.0+r*np.cos(an)); y=cy+r*np.sin(an); q=s*(.020*(1-t)+.012); d.ellipse([x-q,y-q,x+q,y+q],fill=f)
    def motif(cx,cy,s):
        up=-np.pi/2
        for k in range(-3,4): petal(cx,cy-.02*s,up+k*.40,s*(.40-.045*abs(k)),s*(.052-.004*abs(k)))
        for k in range(-3,4): petal(cx,cy-.02*s,up+k*.40,s*(.30-.045*abs(k)),s*.014,0)
        for sg in(-1,1):
            scroll(cx+sg*.17*s,cy+.10*s,sg,s,.115*s,7.5,np.pi*.95); scroll(cx+sg*.12*s,cy+.30*s,sg,s,.075*s,6.5,np.pi*.9)
            petal(cx+sg*.04*s,cy+.20*s,np.pi/2-sg*.75,s*.24,s*.030); petal(cx+sg*.22*s,cy-.02*s,up+sg*.55,s*.2,s*.026)
        petal(cx,cy+.02*s,np.pi/2,s*.42,s*.045); petal(cx,cy+.06*s,np.pi/2,s*.30,s*.014,0)
        d.ellipse([cx-.036*s,cy-.05*s,cx+.036*s,cy+.022*s],fill=255); d.ellipse([cx-.016*s,cy-.03*s,cx+.016*s,cy+.002*s],fill=0)
    for j in range(-1,6):
        for i in range(-1,4): motif(i*S+(S/2 if j%2 else 0), j*S/2+S*.1, S*.78)
    M=np.asarray(im.resize((N,N),Image.LANCZOS))/255.
    M=warp(M,fbm(8,3,51)*.002,fbm(8,3,52)*.002)
    fade=n01(fbm(2,5,53)); stain=n01(fbm(3,7,54)); fib=fbm(128,3,55)
    for nm,a,b in[('papier',(52,62,50),(88,96,70)),('papier2',(74,34,32),(112,58,46))]:
        rgb=mix(col(*a),col(*b),M*(.55+.45*fade)); rgb*= (1+.10*fib)[...,None]
        rgb=mix(rgb,col(98,88,66),.35*fade)
        ring=ss(.03,.0,np.abs(stain-.62))+ss(.03,.0,np.abs(stain-.7))*.6
        rgb*= (1-.30*ss(.5,.85,stain)-.12*ring)[...,None]
        tear=ss(.0,.02,fbm(3,7,56)-.55); edge=ss(.04,.0,np.abs(fbm(3,7,56)-.55))
        pl=col(128,116,98)*(1+.25*fbm(12,5,57))[...,None]; rgb=mix(rgb,pl,tear); rgb+= (edge*(1-tear)*.10)[...,None]
        h=M*.05*(1-tear)-tear*.12+edge*.05+fib*.012; vj=ss(.003,.0,np.minimum(xx%.5,.5-xx%.5)); 
        save(nm,rgb*(1-.4*vj)[...,None],h-vj*.05,.78+.12*M-.1*ring,5)

def plaster():
    a=fbm(3,7,61); st=n01(fbm(2,7,62)); cr=cracks(63,4,.009,.75); fl=ss(0,.02,fbm(5,7,64)-.38)
    rgb=mix(col(120,112,98),col(158,150,134),n01(a)); rgb=mix(rgb,col(88,70,48),.55*ss(.5,.8,st)); rgb=mix(rgb,col(96,86,72),fl*.8)
    save('platre',rgb*(1-.7*cr)[...,None],a*.05-cr*.3-fl*.12+fbm(64,3,65)*.02,.9,5,size=768)
def dormwall():
    # enduit bicolore d'internat, peinture écaillée (bas en v=0..0.4 traité à part par la géométrie)
    a=fbm(3,7,71); fl=ss(0,.015,fbm(4,8,72)-.30); ed=ss(.03,0,np.abs(fbm(4,8,72)-.30)); st=n01(fbm(2,6,73)); cr=cracks(74,4,.008,.7)
    drip=n01(fbm(40,4,75,2))
    rgb=mix(col(104,122,122),col(132,146,140),n01(a)); rgb*= (1-.35*ss(.5,.85,drip)*ss(.3,.7,st))[...,None]
    rgb=mix(rgb,col(140,130,112)*(1+.2*fbm(16,4,76))[...,None],fl); rgb+= (ed*(1-fl)*.10)[...,None]
    save('enduit',rgb*(1-.65*cr)[...,None],a*.03-fl*.14+ed*.05-cr*.25,.62+.3*fl,6)
def checker():
    n=4; U=xx*n;V=yy*n;cx=U.astype(int);cy=V.astype(int);b=(cx+cy)%2; r=np.random.default_rng(8); t=r.random((n,n))[cy%n,cx%n]
    e=np.minimum(np.minimum(U-cx,1-(U-cx)),np.minimum(V-cy,1-(V-cy)))/n
    joint=ss(.004,.0015,e); 
    ms=np.zeros((N,N)); 
    vein=ss(.03,0,np.abs(warp(fbm(4,6,81),t*.37,t*.71)))
    dirt=n01(fbm(4,7,82)); cr=cracks(83,6,.006,.45); chip=ss(0,.03,fbm(18,4,84)-.55)
    w=mix(col(168,160,142),col(128,118,102),vein*.6); k=mix(col(30,30,31),col(84,82,78),vein*.45)
    rgb=np.where(b[...,None]==0,w,k)*(.85+.25*t)[...,None]; rgb=mix(rgb,col(66,56,42),.62*ss(.42,.8,dirt)); rgb=rgb*(1-.75*joint)[...,None]*(1-.6*cr)[...,None]; rgb=mix(rgb,col(70,62,52),chip*.8)
    save('damier',rgb,-joint*.3-cr*.2-chip*.2+t*.05,.16+.5*ss(.38,.75,dirt)+joint*.4+chip*.4,4.5)
def metro():
    rows=8;cols=4;row=(yy*rows).astype(int);X=(xx*cols+.5*(row%2))%cols;c=X.astype(int)%cols;fu=X-X.astype(int);fv=yy*rows-row
    e=np.minimum(np.minimum(fu,1-fu)/cols,np.minimum(fv,1-fv)/rows); r=np.random.default_rng(9);t=r.random((rows,cols))[row%rows,c]
    joint=ss(.0045,.002,e);bev=ss(.014,.0045,e);dirt=n01(fbm(3,7,91));drip=n01(fbm(48,4,92,2));miss=(t>.955)*1.
    craz=ss(.02,0,np.abs(fbm(24,3,93)))*.25
    rgb=mix(col(150,152,138),col(176,176,160),t); rgb*= (1-craz*(.3+.7*t))[...,None]; rgb=mix(rgb,col(84,70,46),.7*ss(.45,.9,dirt*.6+drip*.4)); rgb=mix(rgb,col(52,46,38),joint*.9); rgb=mix(rgb,col(92,84,72)*(1+.3*fbm(20,4,94))[...,None],miss)
    save('faience',rgb,-bev*.1-joint*.2-miss*.3+t*.03,.12+.45*ss(.45,.85,dirt)+joint*.5+miss*.6,5)
def stone():
    rows=6; row=(yy*rows).astype(int); r=np.random.default_rng(10); off=r.random(rows)
    cols=3; X=(xx*cols+off[row%rows])%cols; c=X.astype(int)%cols; fu=X-X.astype(int); fv=yy*rows-row
    wob=fbm(12,4,101)*.007; e=np.minimum(np.minimum(fu,1-fu)/cols,np.minimum(fv,1-fv)/rows)+wob
    t=r.random((rows,cols))[row%rows,c]; joint=ss(.012,.004,e); a=fbm(6,7,102,g=.6); pit=ss(.35,.6,fbm(40,4,103)); moss=n01(fbm(3,6,104))
    rgb=mix(col(70,68,64),col(116,110,100),np.clip(n01(a)*.7+t*.45-.05,0,1)); rgb*= (1-.35*pit)[...,None]; rgb=mix(rgb,col(44,41,37),joint*.85); rgb=mix(rgb,col(46,54,34),.4*ss(.55,.85,moss)*(.4+.6*joint))
    save('pierre',rgb,a*.12-joint*.42-pit*.07+t*.1,.82-.12*moss,6)
def pave():
    d0,d1,i=worley(90,111); e=d1-d0+fbm(16,3,112)*.006; joint=ss(.02,.004,e); a=fbm(8,6,113); wet=n01(fbm(3,5,114))
    rgb=mix(col(48,46,44),col(92,87,80),np.clip(i*.7+n01(a)*.35,0,1)); rgb=mix(rgb,col(24,22,20),joint*.85); pud=ss(.52,.62,wet)
    rgb*= (1-.5*pud)[...,None]
    dome=ss(0,.05,e)
    save('dalles',rgb,(dome*.28+a*.05)*(1-pud*.85),.72-.66*pud,5)
def ground():
    a=fbm(5,8,121,g=.62); d0,d1,i=worley(420,122); peb=ss(.012,.0,d0-.006*i)*(i>.6)*.6
    rgb=mix(col(34,28,21),col(74,62,46),n01(a)); rgb=mix(rgb,mix(col(60,56,50),col(112,106,96),i),peb*.8)
    # feuilles mortes
    im=Image.new('RGBA',(N,N),(0,0,0,0)); d=ImageDraw.Draw(im); r=np.random.default_rng(5)
    hh=Image.new('L',(N,N),0); dh=ImageDraw.Draw(hh)
    for k in range(520):
        x,y=r.random(2)*N; s=8+r.random()*16; an=r.random()*6.3; c=[(92,58,26),(70,42,20),(108,76,36),(58,40,24),(84,40,20)][r.integers(5)]
        pts=[]
        for t in np.linspace(0,2*np.pi,16): rr=s*(.45+.55*abs(np.cos(t))**.7); px=rr*np.cos(t); py=rr*np.sin(t)*.55; pts.append((px*np.cos(an)-py*np.sin(an),px*np.sin(an)+py*np.cos(an)))
        for ox in(-N,0,N):
            for oy in(-N,0,N):
                if -40<x+ox<N+40 and -40<y+oy<N+40:
                    q=[(x+ox+p[0],y+oy+p[1]) for p in pts]; d.polygon(q,fill=c+(235,)); dh.polygon(q,fill=int(120+r.random()*120))
                    d.line([(x+ox-np.cos(an)*s*.8,y+oy-np.sin(an)*s*.8),(x+ox+np.cos(an)*s*.9,y+oy+np.sin(an)*s*.9)],fill=(40,26,14,220))
    L=np.asarray(im)/255.; H=np.asarray(hh)/255.
    rgb=mix(rgb,L[...,:3]*(1+.3*fbm(64,2,125))[...,None],L[...,3]*.9)
    save('sol',rgb,a*.12+peb*.12+H*.10,.85-.12*H,6)
def gravel():
    d0,d1,i=worley(900,131); a=fbm(6,6,132); e=d1-d0; st=ss(.0,.012,e)
    rgb=mix(col(52,48,42),col(128,120,106),np.clip(i*.8+.2*n01(a),0,1))*(.35+.65*st)[...,None]; mud=ss(.1,.45,fbm(3,6,133)); rgb=mix(rgb,col(44,36,27),mud*.75)
    save('gravier',rgb,st*.22*(1-mud*.7)+a*.08,.8-.2*mud,5)
def bark():
    a=fbm(14,6,141,3,.6); r_=1-np.abs(a)*1.8; lich=ss(.1,.5,fbm(5,6,142))
    rgb=mix(col(26,21,17),col(82,70,58),n01(a*1.0+fbm(30,4,143)*.3)); rgb=mix(rgb,col(82,88,74),lich*.35)
    save('ecorce',rgb,n01(a)*.6,.95,7,size=512)
def linen():
    u=np.sin(xx*N*2*np.pi/8); v=np.sin(yy*N*2*np.pi/8); w=(u*v)*.5+.5; a=fbm(3,6,151); fold=fbm(3,4,152,5); st=n01(fbm(3,6,153))
    rgb=mix(col(138,130,114),col(178,170,152),n01(a*.6+fold*.6))*(.9+.1*w)[...,None]; rgb=mix(rgb,col(104,86,58),.45*ss(.58,.85,st))
    save('lin',rgb,fold*.5+w*.012,.95,5,size=768)
def velvet():
    a=fbm(4,6,161); f=fbm(24,3,162,2)
    rgb=mix(col(70,18,20),col(108,34,32),n01(f*.7+a*.5)); save('velours',rgb,f*.35,.9,5,size=512)
def iron():
    a=fbm(5,7,171,g=.6); ru=ss(-.05,.35,fbm(4,7,172)); sc=fbm(90,3,173,5)
    rgb=mix(col(50,50,52),col(82,80,78),n01(sc*.5+a*.5)); rgb=mix(rgb,mix(col(66,34,18),col(120,64,32),n01(fbm(20,5,174))),ru*.85)
    save('fer',rgb,a*.06+ru*.10*n01(fbm(30,4,175)),.38+.5*ru,6)
def brass():
    a=fbm(5,7,181,g=.6); pat=ss(0,.4,fbm(5,6,182))
    rgb=mix(col(150,112,54),col(186,146,78),n01(a)); rgb=mix(rgb,col(62,58,40),pat*.7); save('laiton',rgb,a*.04,.28+.45*pat,5,size=512)
def rug():
    im=Image.new('RGB',(N,N),(74,24,22)); d=ImageDraw.Draw(im)
    def b(m,c,w=0):
        d.rectangle([m,m,N-1-m,N-1-m],outline=c if w else None,fill=None if w else c,width=w or 1)
    b(0,(38,20,16));b(26,(128,98,58));b(38,(28,34,40));b(130,(128,98,58));b(142,(84,26,22))
    for k in range(18):
        p=84; q=60+k*(N-120)/17
        for (x,y) in[(q,p),(q,N-p),(p,q),(N-p,q)]:
            c=[(150,112,64),(110,40,30)][k%2]; d.polygon([(x,y-26),(x+20,y),(x,y+26),(x-20,y)],fill=c); d.ellipse([x-7,y-7,x+7,y+7],fill=(30,34,40))
    c=N//2
    for R,cc in[(330,(34,40,46)),(300,(132,100,60)),(286,(96,32,26)),(200,(34,40,46)),(180,(140,108,66)),(120,(80,24,22)),(50,(140,108,66))]:
        d.polygon([(c+R*np.cos(t)*(1+.12*np.cos(8*t)),c+R*np.sin(t)*(1+.12*np.cos(8*t))) for t in np.linspace(0,2*np.pi,200)],fill=cc)
    a=np.asarray(im.filter(ImageFilter.GaussianBlur(1.6)))/255.; w=np.sin(yy*N*np.pi/3)*.5+.5; f=n01(fbm(4,7,191)); k=fbm(100,3,192)
    a=mix(a,col(70,58,46),.55*ss(.4,.85,f))*(.82+.18*w+.15*k)[...,None]; save('tapis',a,w*.05+k*.05,.97,4)
def roof():
    rows=16;cols=16;row=(yy*rows).astype(int);X=(xx*cols+.5*(row%2))%cols;c=X.astype(int)%cols;fu=X-X.astype(int);fv=yy*rows-row
    r=np.random.default_rng(12);t=r.random((rows,cols))[row%rows,c]; e=np.minimum(np.minimum(fu,1-fu)*.7,(1-fv))
    rgb=mix(col(34,38,44),col(66,70,76),t)*(1-.7*ss(.1,.0,e))[...,None]*(1+.2*fbm(20,4,201))[...,None]
    save('ardoise',rgb,fv*.25+t*.1-ss(.1,0,e)*.2,.5+.2*t,4,size=512)

def rock():
    a=fbm(3,8,211,g=.58); r_=1-np.abs(fbm(5,7,212,g=.55))*2.2; d0,d1,i=worley(40,213); fac=ss(0,.08,d1-d0)
    h=n01(a)*.7+n01(r_)*.35+(i*.25)*fac; wet=n01(fbm(3,5,214))
    rgb=mix(col(38,36,35),col(98,92,84),n01(h*1.0+fbm(30,4,215)*.12)); rgb*= (1-.5*ss(.25,0,n01(h)))[...,None]
    save('roche',rgb,h*.85,.72-.38*ss(.5,.75,wet),7)
def carpet():
    k=np.zeros((N,N,3)); n=4; U=xx*n; V=yy*n*2/1.0; 
    a=np.cos(2*np.pi*U)+np.cos(2*np.pi*V*.5); b_=np.cos(2*np.pi*(U*2))*np.cos(2*np.pi*V)
    c0=col(74,20,26); c1=col(26,24,38); c2=col(150,112,60)
    rgb=mix(c0*np.ones((N,N,1)),c1,ss(.55,.62,a)); rgb=mix(rgb,c2,ss(.10,.0,np.abs(a-.5))); rgb=mix(rgb,c2*.9,ss(1.62,1.7,a)); rgb=mix(rgb,c1,ss(-1.35,-1.45,a)); rgb=mix(rgb,c2,ss(.05,0,np.abs(a+1.3)))
    f=fbm(150,2,221); w=n01(fbm(3,6,222)); rgb=mix(rgb,col(62,48,40),.5*ss(.55,.9,w))*(1+.28*f)[...,None]
    save('moquette',rgb,f*.05,.97,4)
def poster():
    pass
jobs=dict(rock=rock,carpet=carpet,parquet=parquet,damask=damask,plaster=plaster,dormwall=dormwall,checker=checker,metro=metro,stone=stone,pave=pave,ground=ground,gravel=gravel,bark=bark,linen=linen,velvet=velvet,iron=iron,brass=brass,rug=rug,roof=roof,
 planks=lambda:planks('planches',7,1,(112,88,64),(44,33,24),21,gap=.0035,wear=1,rough=.6),
 wood=lambda:planks('bois',1,1,(92,54,32),(38,20,12),22,gap=.0,wear=.35,rough=.36,var=.1))
for k in (sys.argv[1:] or jobs): jobs[k]()
