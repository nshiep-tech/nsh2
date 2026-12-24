"""Tạo ảnh da, tóc, lông mày, lông mi, mắt cho trang từ bộ makehuman-data 1.1.1 (CC0).
Phần da nằm dưới quần áo được tô phẳng, không đưa hình chi tiết vào trang.
Chạy sau makehuman.py: python3 tools/look.py <makehuman-data> data"""
import sys, json, base64, numpy as np
from PIL import Image, ImageDraw, ImageFilter
AS, OUT = sys.argv[1:3]
b64=lambda s,t: np.frombuffer(base64.b64decode(s),t); rig=json.load(open(OUT+'/rig.json')); uv=b64(rig['uv'],'<u2').reshape(-1,2)/65535; quv=b64(rig['quv'],'<u2').reshape(-1,4)
TONE=dict(female=(236,196,176),male=(218,174,148)); BLUSH=dict(female=.5,male=.25)
HEAD={'auricularis','buccalis','colli_ant','colli_lat','colli_post','frontalis','infraorbitalis','mastoidea','mentalis','nasalis','occipitalis','oralis','orbitalis','parietalis','parotideomasseterica','sternocleidomastoidea','suprahyoidea','temporalis','zygomatica'}
SKIN=dict(female='young_lightskinned_female_diffuse3',male='young_lightskinned_male_diffuse3')
for s,f in SKIN.items():
    d=json.load(open(f'{OUT}/{s}.json')); cl=b64(d['cloth'],'i1')/2; q=b64(d['quad'],'<u2').reshape(-1,4); show=cl[q].min(1)<2; names=d['names']; reg=b64(d['reg'],'u1').reshape(-1,4)[:,0]; show&=reg!=names.index('urogenitalis')
    im=Image.open(f'{AS}/skins/textures/{f}.png').convert('RGB'); n=im.size[0]; m=Image.new('L',(n,n),0); dr=ImageDraw.Draw(m)
    for t in quv[show]: dr.polygon([(uv[i,0]*n,(1-uv[i,1])*n) for i in t],fill=255)
    a=np.asarray(im).astype(np.float32); k=np.asarray(m)>0; mean=np.median(a[k],0)
    # làm đều màu giữa mặt, tay và chân: bớt loang rộng, giữ chi tiết nhỏ; màu da do trang nhân thêm
    def low(x,r): return np.asarray(Image.fromarray(np.clip(x,0,255).astype('u1')).resize((n//4,n//4),Image.BOX).filter(ImageFilter.GaussianBlur(r/4)).resize((n,n),Image.BILINEAR)).astype(np.float32)
    w=np.repeat(k[...,None]*255.,3,2); lp=low(a*k[...,None],28)/np.maximum(low(w,28)/255,.05)
    hd=Image.new('L',(n,n),0); dr=ImageDraw.Draw(hd); H=np.array([n_ in HEAD for n_ in names])[reg]
    for t in quv[show&H]: dr.polygon([(uv[i,0]*n,(1-uv[i,1])*n) for i in t],fill=255)
    hd=np.asarray(hd)[...,None]/255; face=np.median(a[(hd[...,0]>0)&(a.mean(2)>165)],0); a=a+(1-hd)*.85*(face-lp)
    im=Image.composite(Image.fromarray(np.clip(a,0,255).astype('u1')),Image.new('RGB',(n,n),tuple(int(x) for x in face)),m)
    grow=im; hole=~k; e=np.asarray(im).copy()          # nới mép các mảnh để không lộ đường nối
    for _ in range(5):
        x=np.where(hole[...,None],0,e).astype(np.float32); o=(~hole).astype(np.float32); S=sum(np.roll(x,d_,(0,1)) for d_ in((2,0),(-2,0),(0,2),(0,-2))); C=sum(np.roll(o,d_,(0,1)) for d_ in((2,0),(-2,0),(0,2),(0,-2))); f_=hole&(C>0); e[f_]=(S[f_]/C[f_][:,None]).astype('u1'); hole&=~f_
    # da sáng hồng hơn, má và tai hồng nhẹ, môi san hô: chỉ là sắc thái chung, không theo gương mặt của ai
    def area(ns,r,by=reg):
        x=Image.new('L',(n,n),0); dr=ImageDraw.Draw(x); ids=[names.index(i) for i in ns]
        for t in quv[show&np.isin(by,ids)]: dr.polygon([(uv[i,0]*n,(1-uv[i,1])*n) for i in t],fill=255)
        return np.asarray(x.filter(ImageFilter.GaussianBlur(r))).astype(np.float32)[...,None]/255
    e=e.astype(np.float32)/face*np.array(TONE[s]); f_=BLUSH[s]; e*=1-area(['zygomatica'],34)*f_*np.array([.0,.2,.15])-area(['auricularis'],14)*f_*np.array([0,.14,.1])-area(['nasalis'],20)*f_*np.array([0,.06,.04])
    red=np.clip(e[...,:1]/np.maximum(e[...,1:2],1)-1.32,0,.5)*2*area(['oralis'],6); e=e*(1-red)+red*(e.mean(2,keepdims=True)*np.array([1.36,.80,.76]))
    deep=np.clip((e[...,:1]/np.maximum(e[...,1:2],1)-1.75)*4,0,1)*(1-area(['oralis'],3)*(e.mean(2,keepdims=True)>150)); e=e*(1-deep)+deep*np.array([112,52,48])     # khoang miệng tối
    im=Image.fromarray(np.clip(e,0,255).astype('u1')); mean=TONE[s]
    im.save(f'{OUT}/skin_{s}.jpg',quality=86); print(s,'tông giữa',mean,'phần hiện',k.mean().round(3))
def tex(src,out,n,q=88,brown=None,flat=None):
    im=Image.open(f'{AS}/{src}.png').convert('RGBA'); a=np.asarray(im).astype(np.float32); w=a[...,3:]/255; sm=lambda x: np.asarray(Image.fromarray(np.clip(x,0,255).astype('u1')).filter(ImageFilter.GaussianBlur(6))).astype(np.float32)
    c=sm(a[...,:3]*w)/np.maximum(sm(np.repeat(w*255,3,2))/255,.02); c=np.where(w>.5,a[...,:3],np.clip(c,0,255))     # kéo màu tóc ra ngoài viền để không bị viền trắng
    if flat: c=np.ones_like(c)*np.array(flat)
    if brown:      # một màu nâu đậm tự nhiên, giữ sợi và vệt bóng
        l=c.mean(2,keepdims=True); b_=sm(np.repeat(l,3,2))[...,:1]; b_=np.maximum(.45*b_+.55*np.median(l[w[...,0]>.5]),8); c=np.clip(np.array(brown)*np.clip(l/b_,.45,1.9),0,255)
    Image.fromarray(np.dstack([c,a[...,3]]).astype('u1')).resize((n,n),Image.LANCZOS).save(f'{OUT}/{out}.webp',quality=q,exact=True)
tex('hair/long01/long01_diffuse','hair_female',1024,brown=(62,43,36)); tex('hair/short02/short02_diffuse','hair_male',1024,brown=(50,39,34))
tex('eyebrows/eyebrow005/eyebrow005','brow_female',256,flat=(74,49,40)); tex('eyebrows/eyebrow001/eyebrow001','brow_male',256,flat=(64,48,42)); tex('eyelashes/eyelashes01/eyelashes01','lash_female',512,flat=(40,28,25)); tex('eyelashes/eyelashes01/eyelashes01','lash_male',256,flat=(48,36,32))
im=np.asarray(Image.open(f'{AS}/eyes/materials/brown_eye.png').convert('RGB').resize((512,512),Image.LANCZOS)).astype(np.float32); l=im.mean(2,keepdims=True); w=np.clip((im[...,:1]-im[...,2:])/60,0,1); im=im*(1-w)+w*(l*np.array([1.32,.92,.7]))*1.05; Image.fromarray(np.clip(im,0,255).astype('u1')).save(f'{OUT}/eye.webp',quality=90)
