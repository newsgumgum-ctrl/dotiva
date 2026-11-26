# DOTIVA — obrada rendera: meko utapanje ivica (da senke ne seku), WebP sa providnošću, isečci za prodavnicu
import os, sys, numpy as np
from PIL import Image
R=os.environ.get('RENDER_DIR','/home/claude/dotiva/render/out'); M='/home/claude/dotiva/site/media'
os.makedirs(M, exist_ok=True)
def feather(im, inner=0.70, outer=0.98, protect=True):
    a=np.asarray(im).astype(np.float32)
    h,w=a.shape[:2]
    y,x=np.mgrid[0:h,0:w]
    dx=(x-(w-1)/2)/((w-1)/2); dy=(y-(h-1)/2)/((h-1)/2)
    d=np.sqrt(dx**2+dy**2*0.92)
    t=np.clip((d-inner)/(outer-inner),0,1); m=1-(t*t*(3-2*t))
    # dodatno utapanje uz same ivice okvira
    e=np.minimum.reduce([x/(w*0.07), (w-1-x)/(w*0.07), y/(h*0.06), (h-1-y)/(h*0.06)]); e=np.clip(e,0,1)
    keep=(a[...,3]>=248)&(d<inner+0.06)&protect   # kesica u sredini ostaje netaknuta, utapaju se senke i ivice
    a[...,3]=np.where(keep, a[...,3], a[...,3]*m*e)
    return Image.fromarray(a.astype(np.uint8),'RGBA')
def save(im, path, q=80):
    im.save(path,'WEBP',quality=q,method=6,alpha_quality=85)
def thumb(im, path, size=560):
    a=np.asarray(im); al=a[...,3]
    ys,xs=np.where(al>230)
    if len(xs)==0: return
    x0,x1,y0,y1=xs.min(),xs.max(),ys.min(),ys.max()
    pw=(x1-x0); ph=(y1-y0)
    x0=max(0,int(x0-pw*0.16)); x1=min(a.shape[1],int(x1+pw*0.16)); y0=max(0,int(y0-ph*0.05)); y1=min(a.shape[0],int(y1+ph*0.1))
    c=im.crop((x0,y0,x1,y1))
    c=feather(c,0.75,1.0)
    c.thumbnail((size,size*1.3))
    save(c,path,82)
done=0
for pid in ['jutro','mir','noc','reset','ciklus']:
    d=f'{R}/turn_{pid}'
    if not os.path.isdir(d): continue
    for f in sorted(os.listdir(d)):
        if not f.endswith('.png'): continue
        k=int(f[:2]); im=Image.open(f'{d}/{f}').convert('RGBA')
        save(feather(im),f'{M}/{pid}-{k}.webp'); done+=1
        if k==2: thumb(im,f'{M}/{pid}-thumb.webp')
for name,src in (('hero-0','hero/00.png'),('hero-1','hero/01.png'),('outro','outro/00.png'),('patch','patch/00.png')):
    p=f'{R}/{src}'
    if os.path.exists(p):
        im=Image.open(p).convert('RGBA'); save(feather(im,0.62,0.99,protect=False) if name=='patch' else feather(im,0.70,0.99),f'{M}/{name}.webp',82); done+=1
p=f'{R}/turn_probni/00.png'
if os.path.exists(p):
    im=Image.open(p).convert('RGBA'); save(feather(im),f'{M}/probni.webp'); thumb(im,f'{M}/probni-thumb.webp'); done+=1
print('processed',done)
