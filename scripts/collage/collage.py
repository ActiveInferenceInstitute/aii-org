"""Torn-paper collages for the dark page headers.

    python3 scripts/collage/collage.py fetch            # download the YouTube stills (by video ID)
    node    scripts/collage/capture.cjs                 # screenshot the simulations, render the drawn cards
    python3 scripts/collage/collage.py build all        # or: build research tools ...
    python3 scripts/collage/collage.py build tools --out /tmp/try   # try a change without touching assets/

Pages, pieces, positions and labels live in specs.json; source crops live in the table F below.
See README.md in this folder.
"""
import json, math, random, sys, urllib.request
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageEnhance, ImageOps, ImageFont, ImageChops

BASE = Path(__file__).resolve().parent
CACHE = BASE / '.cache'
ASSETS = BASE.parent.parent / 'assets' / 'collage'
CW, CH = 2400, 960
rng = random.Random(7)
canvas = None

# name: (source under .cache/, crop box (left, top, right, bottom) or None, treatment)
# Treatments: 'photo' = coarse halftone (use for every frame that shows people), 'photo-red' = the same in vermilion,
# 'photo-fine' = a finer halftone, still a dot screen, for people where a little more of the scene should read,
# 'slide' = slightly desaturated and warmed, 'vivid' = nearly as captured, 'paper' = as drawn.
# Slide crops are trimmed to leave out presenters' video tiles; keep it that way when changing a box.
F = {
    'friston2025'   : ('yt/VTivWre-8Kk/maxres1.jpg', (0, 150, 1270, 515), 'photo'),
    'grid2021'      : ('yt/szCSh8pVEa4/maxres1.jpg', (0, 0, 1280, 720), 'photo'),
    'grid2020'      : ('yt/y4tljwMAWho/maxres1.jpg', (0, 0, 1280, 720), 'photo'),
    'trio2024'      : ('yt/WxTOeCnQNmY/maxres2.jpg', (250, 0, 1200, 560), 'photo'),
    'trio2024full'  : ('yt/WxTOeCnQNmY/maxres2.jpg', (0, 40, 1280, 545), 'photo-fine'),
    'duo2025'       : ('yt/VTivWre-8Kk/maxres1.jpg', (0, 110, 1280, 580), 'photo-fine'),
    'gatherfine'    : ('yt/ogV63M3uTlQ/maxres1.jpg', (0, 30, 1280, 450), 'photo-fine'),
    'ls2020grid'    : ('yt/y4tljwMAWho/maxres1.jpg', (160, 0, 1120, 560), 'photo-fine'),
    'sym2022trio'   : ('yt/zm2d9o5n0PU/maxres1.jpg', (40, 0, 1240, 660), 'photo-fine'),
    'model2024'     : ('yt/ygmAhA18mkQ/maxres1.jpg', (0, 0, 1280, 720), 'photo'),
    'gather'        : ('yt/ogV63M3uTlQ/maxres1.jpg', (0, 0, 1280, 720), 'photo'),
    'karl2021'      : ('yt/INRaCBikpso/maxres3.jpg', (0, 0, 1280, 720), 'photo'),
    'blanket26'     : ('yt/-v4IaFY9MZI/maxres3.jpg', (0, 30, 940, 720), 'slide'),
    'nature'        : ('yt/cIBIecj7UZE/maxres1.jpg', (90, 20, 1180, 505), 'slide'),
    'hier'          : ('yt/cIBIecj7UZE/maxres3.jpg', (150, 20, 1180, 515), 'slide'),
    'factorial'     : ('yt/4zc0Eh23LmI/maxres2.jpg', (0, 0, 1100, 720), 'slide'),
    'book'          : ('yt/imqNCmLJMts/maxres1.jpg', (380, 120, 880, 700), 'slide'),
    'bayes'         : ('yt/imqNCmLJMts/maxres3.jpg', (380, 80, 1000, 420), 'slide'),
    'factor'        : ('yt/qUJK1IDxKzg/maxres1.jpg', (380, 80, 1000, 700), 'slide'),
    'waves'         : ('yt/qUJK1IDxKzg/maxres2.jpg', (500, 60, 1100, 700), 'slide'),
    'chroma'        : ('yt/XSYxOt8CRDI/maxres1.jpg', (0, 0, 1280, 540), 'vivid'),
    'anatomy'       : ('yt/ccze9ay8D0o/maxres1.jpg', (250, 40, 830, 680), 'slide'),
    'neurons'       : ('yt/Wp7OebX_k70/maxres3.jpg', (370, 40, 930, 520), 'slide'),
    'hexriver'      : ('yt/ULPPTRUvmg4/maxres2.jpg', (0, 40, 1280, 720), 'slide'),
    'sym26'         : ('yt/7hxWcEat7Z0/maxres2.jpg', (0, 0, 1280, 720), 'vivid'),
    'cochlea'       : ('sims/cochlea_v2.png', (180, 0, 1300, 740), 'vivid'),
    'fish'          : ('sims/fish_school_v2.png', (252, 436, 1292, 900), 'vivid'),
    'ring'          : ('sims/active_inference_network_v2.png', (140, 440, 1300, 900), 'vivid'),
    'ink'           : ('sims/living_ink_v2.png', (140, 392, 840, 832), 'vivid'),
    'murm'          : ('sims/murmuration.png', (160, 12, 740, 872), 'vivid'),
    'desert'        : ('sims/harvester_ants.png', (140, 0, 840, 416), 'vivid'),
    'stair'         : ('sims/staircase.png', (160, 148, 800, 828), 'vivid'),
    'cube'          : ('sims/perception_flips.png', (140, 12, 840, 512), 'vivid'),
    'rally'         : ('sims/arcade_rally.png', (140, 400, 860, 900), 'vivid'),
    'ants'          : ('sims/ant_colony_v2.png', (140, 0, 840, 380), 'vivid'),
    'pomdp'         : ('cards/pomdp.png', None, 'paper'),
    'eqs'           : ('cards/eqs.png', None, 'paper'),
    'mblanket'      : ('cards/blanket.png', None, 'paper'),
    'woodlice'      : ('sims/woodlice.png', (0, 0, 1055, 660), 'vivid'),
    'woodpeek'      : ('sims/woodlice-peek.png', (150, 0, 1055, 660), 'vivid'),
    'harvest'       : ('sims/harvester-later.png', (0, 0, 1118, 699), 'vivid'),
    'tunnel'        : ('sims/harvester-nest.png', (0, 420, 1118, 699), 'vivid'),
    'starlings'     : ('sims/starlings.png', (250, 0, 1737, 978), 'vivid'),
    'starlings2'    : ('sims/starlings-later.png', (500, 0, 1737, 700), 'vivid'),
    'trails'        : ('sims/ant-trails.png', (0, 0, 1055, 660), 'vivid'),
    'blankets'      : ('sims/blankets.png', (0, 0, 1055, 1004), 'vivid'),
    'tree'          : ('sims/tree.png', (0, 0, 1055, 660), 'vivid'),
    'tmaze'         : ('sims/tmaze.png', (0, 0, 1055, 660), 'vivid'),
    'homeostat'     : ('yt/P3h51-J4g8M/maxres2.jpg', (0, 0, 1060, 560), 'slide'),
    'sensorimotor'  : ('yt/P3h51-J4g8M/maxres3.jpg', (0, 0, 1060, 560), 'slide'),
    'stateful'      : ('yt/ynekj8F4zeY/maxres1.jpg', (300, 0, 1190, 500), 'slide'),
    'components'    : ('yt/ynekj8F4zeY/maxres3.jpg', (0, 0, 1190, 520), 'slide'),
    'scaling'       : ('yt/T5nG_5UZ_yk/maxres2.jpg', (0, 0, 1140, 720), 'slide'),
    'spikes'        : ('yt/T5nG_5UZ_yk/maxres3.jpg', (0, 0, 1140, 720), 'slide'),
    'chalk'         : ('yt/LI_ZIXys1xU/maxres3.jpg', (180, 100, 1200, 720), 'slide'),
    'fig21'         : ('yt/U0rdFwflr4M/maxres1.jpg', (0, 100, 975, 720), 'slide'),
    'lowroad'       : ('yt/U0rdFwflr4M/maxres2.jpg', (0, 100, 975, 720), 'slide'),
    'mbbook'        : ('yt/PHfgUApaWgk/maxres1.jpg', (0, 100, 975, 720), 'slide'),
    'fig33'         : ('yt/PHfgUApaWgk/maxres2.jpg', (0, 100, 975, 720), 'slide'),
    'handeq'        : ('yt/K9X0WsKx-mQ/maxres1.jpg', (0, 140, 1000, 720), 'slide'),
    'regress'       : ('yt/K9X0WsKx-mQ/maxres2.jpg', (60, 100, 1000, 720), 'slide'),
    'timeline'      : ('yt/dU2AEEsBLw4/maxres1.jpg', (0, 0, 1100, 720), 'slide'),
    'catnorm'       : ('yt/dU2AEEsBLw4/maxres3.jpg', (0, 0, 1100, 720), 'slide'),
    'surface'       : ('yt/qwjwbiJ1LLw/maxres2.jpg', (260, 60, 1100, 600), 'vivid'),
    'bigbayes'      : ('yt/7UbCTp7BAUQ/maxres3.jpg', (790, 345, 1250, 720), 'slide'),
    'ontology'      : ('yt/Z-giW2yeZ7A/maxres2.jpg', (0, 0, 1280, 720), 'vivid'),
    'podium'        : ('yt/QmVuId8SY8k/maxres2.jpg', (0, 0, 1280, 720), 'photo'),
    'grid2022'      : ('yt/pJy1M1RnirA/maxres1.jpg', (0, 0, 1280, 720), 'photo'),
    'insights'      : ('yt/N5H5I6cvcrQ/maxres2.jpg', (0, 0, 1280, 720), 'photo'),
    'q5grid'        : ('yt/q5ZKdxc2tZI/maxres1.jpg', (0, 0, 1280, 720), 'photo'),
    'jl'            : ('yt/5uTr029Vzkg/maxres1.jpg', (0, 0, 1060, 700), 'slide'),
    'ppl'           : ('yt/5uTr029Vzkg/maxres3.jpg', (0, 0, 1060, 700), 'slide'),
    'depth'         : ('yt/4zc0Eh23LmI/maxres3.jpg', (0, 0, 1100, 720), 'slide'),
    'symroute'      : ('yt/7hxWcEat7Z0/maxres3.jpg', (0, 0, 1280, 720), 'vivid'),
    'symdebate'     : ('yt/7hxWcEat7Z0/maxres1.jpg', (0, 0, 1280, 720), 'vivid'),
    'futclim'       : ('yt/-v4IaFY9MZI/maxres1.jpg', (0, 60, 560, 480), 'slide'),
    'gauss'         : ('cards/gauss.png', None, 'paper'),
    'cover22'       : ('../../../assets/textbook-cover.jpg', None, 'vivid'),   # Parr, Pezzulo & Friston (2022)
    'cover26'       : ('../../../assets/fundamentals-26.jpg', None, 'vivid'),  # Namjoshi (2026)
    'pc'            : ('cards/pc.png', None, 'paper'),
    'amat'          : ('cards/amat.png', None, 'paper'),
    'learn'         : ('cards/learn.png', None, 'paper'),
    'land'          : ('cards/land.png', None, 'paper'),
    'notes'         : ('cards/card.png', None, 'paper'),
}

def mono(size):
    for p in ('/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf', '/Library/Fonts/Menlo.ttc', 'C:/Windows/Fonts/consola.ttf'):
        try: return ImageFont.truetype(p, size)
        except OSError: pass
    return ImageFont.load_default(size)

def noise1d(n, amp, seed):
    r=random.Random(seed); t=np.arange(n,dtype=float); out=np.zeros(n)
    for o in range(6):
        f=(2**o)*r.uniform(.6,1.4)/max(n,1)*2.2; ph=r.uniform(0,6.28)
        out+=np.sin(t*f*math.pi+ph)/(2.1**o)
    out+=np.array([r.uniform(-.09,.09) for _ in range(n)])
    return out/ max(1e-6,np.abs(out).max())*amp

def torn_poly(w,h,torn,amp,seed,grow=0):
    # torn: (top,right,bottom,left) booleans; returns list of points (clockwise)
    pts=[]; step=4; k=0
    edges=[((0,0),(w,0),(0,-1)),((w,0),(w,h),(1,0)),((w,h),(0,h),(0,1)),((0,h),(0,0),(-1,0))]
    for i,((x0,y0),(x1,y1),(nx,ny)) in enumerate(edges):
        L=int(math.hypot(x1-x0,y1-y0)); n=max(2,L//step)
        a=amp if torn[i] else 0.8
        d=noise1d(n,a,seed*13+i)
        g=noise1d(n,grow*0.5,seed*7+i)+grow if (torn[i] and grow) else np.zeros(n)
        for j in range(n):
            t=j/n; x=x0+(x1-x0)*t; y=y0+(y1-y0)*t
            off=d[j]-abs(a)*0.5 + g[j]
            pts.append((x+nx*off, y+ny*off))
    return pts

def mask_from(pts,w,h,pad):
    S=2; m=Image.new('L',((w+2*pad)*S,(h+2*pad)*S),0)
    ImageDraw.Draw(m).polygon([((x+pad)*S,(y+pad)*S) for x,y in pts],fill=255)
    return m.resize((w+2*pad,h+2*pad),Image.LANCZOS)

def halftone(im, pitch=5, ink=(38,34,31), paper=(232,225,210), blur=1.6, angle=37, down=7):
    g=ImageOps.grayscale(im); w,h=g.size
    small=g.resize((max(8,w//down),max(8,h//down)),Image.BOX).resize((w,h),Image.BICUBIC).filter(ImageFilter.GaussianBlur(blur))
    a=np.asarray(ImageOps.autocontrast(small,cutoff=2),dtype=float)/255
    yy,xx=np.mgrid[0:h,0:w].astype(float); c,s=math.cos(math.radians(angle)),math.sin(math.radians(angle))
    u=(xx*c+yy*s)/pitch; v=(-xx*s+yy*c)/pitch
    screen=(np.cos(2*math.pi*u)+np.cos(2*math.pi*v))/4+.5
    dark=(1-a)>screen*1.02
    out=np.zeros((h,w,3),dtype=np.uint8); out[:]=paper; out[dark]=ink
    o=Image.fromarray(out); return o.filter(ImageFilter.GaussianBlur(.6))

def treat(im,kind):
    im=im.convert('RGB')
    if kind=='photo': return halftone(im)
    if kind=='photo-red': return halftone(im,ink=(181,64,42))
    if kind=='photo-fine': return halftone(im,pitch=3.6,blur=.9,down=4)
    if kind=='slide':
        im=ImageEnhance.Color(im).enhance(.72); im=ImageChops.multiply(im,Image.new('RGB',im.size,(255,247,232))); return ImageEnhance.Contrast(im).enhance(1.04)
    if kind=='vivid': return ImageEnhance.Color(im).enhance(.92)
    return im

def paper_tex(w,h,base=(244,240,230)):
    n=np.random.default_rng(rng.randint(0,9999)).normal(0,6,(h,w,1))
    a=np.clip(np.array(base,dtype=float)[None,None,:]+n,0,255).astype(np.uint8)
    return Image.fromarray(a).filter(ImageFilter.GaussianBlur(.7))

def piece(im, torn=(1,0,1,0), amp=14, rim=7, seed=1, rimcol=(246,243,236)):
    w,h=im.size; pad=40
    inner=mask_from(torn_poly(w,h,torn,amp,seed),w,h,pad)
    outer=mask_from(torn_poly(w,h,torn,amp,seed,grow=rim),w,h,pad)
    lay=Image.new('RGBA',(w+2*pad,h+2*pad),(0,0,0,0))
    pt=paper_tex(w+2*pad,h+2*pad,rimcol).convert('RGBA'); pt.putalpha(outer); lay=Image.alpha_composite(lay,pt)
    ii=Image.new('RGBA',lay.size,(0,0,0,0)); ii.paste(im.convert('RGBA'),(pad,pad)); ii.putalpha(ImageChops.multiply(inner, ii.getchannel('A')))
    lay=Image.alpha_composite(lay,ii)
    return lay

def tape(w=150,h=46,seed=3):
    t=Image.new('RGBA',(w,h),(236,226,196,118))
    m=mask_from(torn_poly(w,h,(0,1,0,1),5,seed),w,h,10)
    out=Image.new('RGBA',m.size,(0,0,0,0)); out.paste(t,(10,10)); out.putalpha(ImageChops.multiply(m,out.getchannel('A'))); return out


def frag(name,width,kind=None):
    f,box,k=F[name]; im=Image.open(CACHE/f).convert('RGB'); im=im.crop(box) if box else im
    im=im.resize((width,int(im.height*width/im.width)),Image.LANCZOS)
    return treat(im,kind or k)


def strip(w,h,col,seed):
    return piece(paper_tex(w,h,col),torn=(1,1,1,1),amp=10,rim=5,seed=seed)


def label(text,seed,col=(240,233,214),ink=(40,36,34)):
    f=mono(26)
    w=int(f.getlength(text))+40; im=paper_tex(w,52,col); ImageDraw.Draw(im).text((20,11),text,font=f,fill=ink)
    return piece(im,torn=(0,1,0,1),amp=6,rim=3,seed=seed)


# Skeletons: (cx, cy, width, rot), listed back to front. The last 3 big slots are the 'hero' science positions.
A=[(1080,70,420,-2),(560,40,440,2.5),(90,110,340,-6),(1330,90,230,-4),(190,880,400,-4),(560,930,300,5),(960,905,380,3),
   (1560,200,470,-2.5),(2230,150,620,4),(1900,300,500,-3),(2140,470,360,-5),(1560,560,540,2),(1310,640,230,-3),(1270,850,430,3),
   (2120,690,600,1.5),(1760,790,230,-6),(1860,930,540,-1.5),(2330,480,210,6),(2010,60,300,-5),(2380,330,250,7),(2300,900,260,-3),
   (1420,380,280,3),(1650,380,330,-3),(1060,560,250,-2)]
B=[(1180,90,300,-5),(760,60,380,2),(250,80,360,-3),(180,900,380,4),(620,920,320,-3),(1000,910,340,2),
   (1500,110,520,-3),(2250,200,560,3),(1350,640,380,2.5),(2180,560,460,-4),(1450,900,300,4),(2120,860,560,-1),
   (1820,330,600,-1.5),(1650,700,520,2),(2350,420,240,7),(1350,330,250,-6),(1950,80,260,4),(2380,760,220,-6),(1880,560,230,5),(1560,470,220,-4)]
def flipy(sk): return [(x,CH-y,w,-r) for x,y,w,r in sk]
def home(sk):  # mirror right-zone pieces onto the left as well, for centred text
    right=[s for s in sk if s[0]>1300]
    return [(CW-x,y,w,-r) for x,y,w,r in right]+right
SK={'A':A,'B':B,'C':flipy(A),'D':flipy(B),'H':home(B)}
def build(spec):
    """Lay out one collage. With 'zoom' ({scale, size, pieces, out}), the composition is laid at its usual
    size in the middle of a larger sheet, a ring of further pieces is laid around it on an even, jittered
    grid, and the sheet is scaled down to 'out' (default the canvas): a zoomed-out view. A taller 'out'
    suits a taller header."""
    global canvas, CW, CH
    rng.seed(spec.get('seed',7))
    z=spec.get('zoom'); W0,H0=CW,CH
    OW,OH=(z.get('out') or [W0,H0]) if z else (W0,H0)
    if z: CW,CH=round(OW/z['scale']),round(OH/z['scale'])
    canvas=Image.new('RGBA',(CW,CH),(0,0,0,0))
    ox,oy=(CW-W0)//2,(CH-H0)//2
    if z:  # the outer ring, behind everything: an even jittered grid over the sheet, outside the composition
        r2=random.Random(41); ring=[]; step=z.get('step',330)
        nx,ny=round(CW/step),round(CH/(step*.8))
        for j in range(ny):
            for i in range(nx):
                cx=(i+.5+(.5 if j%2 else 0))*CW/nx+r2.uniform(-50,50); cy=(j+.5)*CH/ny+r2.uniform(-40,40)
                if abs(cx-CW/2)<W0/2-170 and abs(cy-CH/2)<H0/2-130: continue  # under the composition
                ring.append((cx/CW*W0,cy/CH*H0,r2.uniform(300,400),r2.uniform(-6,6)))
        r2.shuffle(ring); names=(z['pieces']*3)[:len(ring)]
        for k,((cx,cy,w,rot),n) in enumerate(zip(ring,names)):
            kind=None
            if ':' in n: n,kind=n.split(':')
            lay=piece(frag(n,int(w*z.get('size',1)),kind),torn=(1,1,1,1),amp=rng.uniform(7,13),rim=rng.uniform(7,13),seed=500+k)
            x,y,ww,hh=place2(lay,cx/W0*CW,cy/H0*CH,rot)
            if k%3==1: place2(tape(seed=500+k),x+ww*rng.uniform(.25,.75),y+30,rot+rng.uniform(-12,12),shadow=False)
    sk=[(x+ox,y+oy,w,r) for x,y,w,r in SK[spec['skeleton']]]; names=spec['pieces']
    for (w,h,col,cx,cy,r) in spec.get('underlays',[]): place2(strip(w,h,tuple(col),rng.randint(1,99)),cx+ox,cy+oy,r)
    for i,(slot,n) in enumerate(zip(sk,names)):
        if n is None: continue
        cx,cy,w,rot=slot; kind=None
        if ':' in n: n,kind=n.split(':')
        im=frag(n,w,kind); torn=(1,1,1,1)
        if i%4==1: torn=(0,0,1,0) if i%8==1 else (0,1,0,0)
        lay=piece(im,torn=torn,amp=rng.uniform(7,13),rim=rng.uniform(7,13),seed=i+spec.get('seed',7)*31)
        x,y,ww,hh=place2(lay,cx,cy,rot)
        if i%3==0: place2(tape(seed=i),x+ww*rng.uniform(.25,.75),y+30,rot+rng.uniform(-12,12),shadow=False)
    for k,(n,cx,cy,w,rot) in enumerate(spec.get('extras',[])):  # pieces added on top of the skeleton
        kind=None
        if ':' in n: n,kind=n.split(':')
        lay=piece(frag(n,w,kind),torn=(1,1,1,1),amp=rng.uniform(7,13),rim=rng.uniform(7,13),seed=900+k)
        x,y,ww,hh=place2(lay,cx+ox,cy+oy,rot); place2(tape(seed=900+k),x+ww*.5,y+28,rot+6,shadow=False)
    for j,(txt,cx,cy,r) in enumerate(spec.get('labels',[])): place2(label(txt,j+60),cx+ox,cy+oy,r)
    g=Image.new('RGBA',(CW,CH),(0,0,0,0)); d=ImageDraw.Draw(g)
    for _ in range(9):
        x=rng.uniform(0 if spec['skeleton']=='H' else CW/2,CW); y=rng.uniform(0,CH); a=rng.uniform(40,120); b=rng.uniform(25,70)
        d.ellipse((x-a,y-b,x+a,y+b),fill=(255,255,240,16))
    canvas=Image.alpha_composite(canvas,g.filter(ImageFilter.GaussianBlur(14)))
    if z: canvas=canvas.resize((OW,OH),Image.LANCZOS); CW,CH=W0,H0
    return canvas
def place2(lay,cx,cy,rot,shadow=True):
    global canvas
    r=lay.rotate(rot,resample=Image.BICUBIC,expand=True); x=int(cx-r.width/2); y=int(cy-r.height/2)
    L=Image.new('RGBA',(CW,CH),(0,0,0,0))
    if shadow:
        a=r.getchannel('A').filter(ImageFilter.GaussianBlur(9)).point(lambda v:int(v*.55)); sh=Image.new('RGBA',r.size,(0,0,0,255)); sh.putalpha(a); L.paste(sh,(x+6,y+9),sh)
        canvas=Image.alpha_composite(canvas,L); L=Image.new('RGBA',(CW,CH),(0,0,0,0))
    L.paste(r,(x,y),r); canvas=Image.alpha_composite(canvas,L); return (x,y,r.width,r.height)

def bake(m, alpha, name, out):
    """Darken into the header's near-black and write the desktop and phone versions."""
    rgb = ImageEnhance.Color(m.convert('RGB')).enhance(.6); a = m.getchannel('A').point(lambda v: int(v * alpha))
    lay = rgb.convert('RGBA'); lay.putalpha(a); bg = Image.new('RGBA', m.size, (10, 10, 10, 255)); bg.alpha_composite(lay); img = bg.convert('RGB')
    out.mkdir(parents=True, exist_ok=True)
    img.save(out / f'{name}.webp', quality=72, method=6)
    img.resize((1200, round(1200 * img.height / img.width)), Image.LANCZOS).save(out / f'{name}-sm.webp', quality=70, method=6)
    prev = Image.new('RGBA', m.size, (28, 26, 24, 255)); prev.alpha_composite(m)
    prev.convert('RGB').resize((1200, round(1200 * m.height / m.width))).save(out / f'{name}-preview.jpg', quality=82) if out != ASSETS else None

def fetch():
    ids = sorted({f.split('/')[1] for f, _, _ in F.values() if f.startswith('yt/')})
    for vid in ids:
        for n in (1, 2, 3):
            dest = CACHE / 'yt' / vid / f'maxres{n}.jpg'
            if dest.exists(): continue
            dest.parent.mkdir(parents=True, exist_ok=True)
            try: dest.write_bytes(urllib.request.urlopen(f'https://i.ytimg.com/vi/{vid}/maxres{n}.jpg', timeout=30).read())
            except Exception as e: print('missing', vid, n, e)
    print(f'{len(ids)} videos in .cache/yt')

if __name__ == '__main__':
    args = sys.argv[1:]
    if not args or args[0] not in ('fetch', 'build'): sys.exit(__doc__)
    if args[0] == 'fetch': fetch(); sys.exit()
    out = ASSETS
    if '--out' in args: i = args.index('--out'); out = Path(args[i + 1]); del args[i:i + 2]
    specs = json.loads((BASE / 'specs.json').read_text())
    names = list(specs) if args[1:] == ['all'] else args[1:]
    for name in names:
        spec = specs[name]
        bake(build(spec), spec.get('alpha', .24), spec.get('out', name), out); print('built', name)
