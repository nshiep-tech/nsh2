"""Tạo data/female.json và data/male.json từ MakeHuman (CC0): đưa về tư thế giải phẫu, chuyển tên vùng từ mô hình BodyParts3D.
Chạy: python3 tools/makehuman.py <makehuman/data> <thư mục có bones/> data"""
import sys, json, base64, numpy as np
from scipy.spatial import cKDTree
import scipy.sparse as sp
from scipy.sparse.linalg import splu
MH, W, OUT = sys.argv[1:4]
# ---- lưới gốc
V=[]; quads=[]; g=''; eye={'helper-l-eye':set(),'helper-r-eye':set()}
for l in open(MH+'/3dobjs/base.obj'):
    if l.startswith('v '): V.append([float(x) for x in l.split()[1:4]])
    elif l.startswith('g '): g=l.split()[1]
    elif l.startswith('f '):
        q=[int(x.split('/')[0])-1 for x in l.split()[1:]]
        if g=='body': quads.append(q if len(q)==4 else q+[q[2]])
        elif g in eye: eye[g].update(q)
V=np.array(V)*100; quads=np.array(quads); used=np.unique(quads); print('verts',len(used),'quads',len(quads),'tri',(quads[:,2]==quads[:,3]).sum(),'max',used.max())   # mm, y lên trên, z phía trước
eyes=[sorted(eye[k]) for k in eye]
def target(n):
    d=np.zeros_like(V)
    for l in open(f'{MH}/targets/{n}.target'):
        if l[0] not in '#\n':
            a=l.split(); d[int(a[0])]=[float(x)*100 for x in a[1:4]]
    return d
# ---- xương và tư thế
rig=json.load(open(MH+'/rigs/default.mhskel')); wj=json.load(open(MH+'/rigs/default_weights.mhw'))['weights']
B=list(rig['bones']); bi={b:i for i,b in enumerate(B)}; WT=np.zeros((len(V),len(B)))
for b,l in wj.items():
    for i,w in l: WT[i,bi[b]]+=w
WT/=np.maximum(WT.sum(1,keepdims=True),1e-9)
joint=lambda X,b,e='head': X[rig['joints'][rig['bones'][b][e]]].mean(0)
bone=lambda n: (lambda v: np.c_[v[:,0],v[:,2],-v[:,1]])(np.load(f'{W}/bones/{n}.npz')['v'])     # BP3D sang trục của trang
hum,rad,uln=bone('humL'),bone('radL'),bone('ulnL')
SH=hum[hum[:,1]>1318].mean(0); EL=hum[hum[:,1]<1058].mean(0); WR=np.vstack([rad[rad[:,1]<825],uln[uln[:,1]<825]]).mean(0); mc=bone('mc3L'); K3=mc[mc[:,1]<738].mean(0)
fm=bone('femL'); HP=fm[(fm[:,0]<62)&(fm[:,1]>790)].mean(0); AN=bone('talL').mean(0)
unit=lambda v: v/np.linalg.norm(v)
def frame(d,n): d=unit(d); s=unit(np.cross(n,d)); return np.c_[d,s,np.cross(d,s)]
def rotmin(a,b):
    a,b=unit(a),unit(b); v=np.cross(a,b); K=np.array([[0,-v[2],v[1]],[v[2],0,-v[0]],[-v[1],v[0],0]]); return np.eye(3)+K+K@K/(1+a@b)
from scipy.spatial.transform import Rotation as Ro
avg={s:V+sum(target(f'macrodetails/{r}-{s}-young') for r in('african','asian','caucasian'))/3 for s in('female','male')}
def pose_rot(X):
    s,e,w,k2,k5,k3=[joint(X,b) for b in('upperarm01.L','lowerarm01.L','wrist.L','finger2-1.L','finger5-1.L','finger3-1.L')]
    pn=np.cross(k5-w,k2-w); pn=pn if pn[1]<0 else -pn                  # lòng bàn tay của tư thế gốc hướng xuống
    print('palm normal',unit(pn).round(2),'upper',unit(e-s).round(2),'fore',unit(w-e).round(2))
    Ru=rotmin(e-s,EL-SH); Rl=rotmin(Ru@(w-e),WR-EL)@Ru; Rh=frame(K3-WR,np.array([0,.1,1.]))@frame(k3-w,pn).T
    rel=Ro.from_matrix(Rh@Rl.T).as_rotvec(); f=lambda t: Ro.from_rotvec(rel*t).as_matrix()@Rl
    R={}
    for b in B:
        if not b.endswith('.L'): continue
        n=b[:-2]
        if n.startswith('upperarm'): R[b]=(Ru,)
        elif n=='shoulder01': R[b]=(Ro.from_rotvec(Ro.from_matrix(Ru).as_rotvec()*.35).as_matrix(),)
        elif n=='lowerarm01': R[b]=(f(.3),)
        elif n=='lowerarm02': R[b]=(f(.75),)
        elif n=='wrist' or n.startswith(('metacarpal','finger')): R[b]=(Rh,)
    h,an=joint(X,'upperleg01.L'),joint(X,'foot.L'); Rg=rotmin(an-h,AN-HP)      # khép chân về gần song song, giữ bàn chân phẳng
    for b in B:
        if b.endswith('.L') and b.startswith(('upperleg','lowerleg')): R[b]=(Rg,)
        elif b.endswith('.L') and b.startswith(('foot','toe')): R[b]=(np.eye(3),)
    M=np.diag([-1,1,1]); return {**{b:r[0] for b,r in R.items()},**{b[:-1]+'R':M@r[0]@M for b,r in R.items()}}
def pose(X,R):      # tuyến tính theo X, nên áp được cho cả hình gốc lẫn độ lệch
    Y=np.zeros_like(X); rest=np.ones(len(X))
    for S in 'LR':
        s,e,w=[joint(X,b+'.'+S) for b in('upperarm01','lowerarm01','wrist')]
        U=R['upperarm01.'+S]; e2=s+U@(e-s); L=R['lowerarm02.'+S]; w2=e2+R['lowerarm01.'+S]@((w-e)*.5)+L@((w-e)*.5)
        hp,ank=joint(X,'upperleg01.'+S),joint(X,'foot.'+S); an2=hp+R['upperleg01.'+S]@(ank-hp)
        for b,Rb in R.items():
            if not b.endswith(S): continue
            n=b[:-2]; p,q=(hp,hp) if n.startswith(('upperleg','lowerleg')) else (ank,an2) if n.startswith(('foot','toe')) else (s,s) if n.startswith(('upperarm','shoulder')) else (e,e2) if n=='lowerarm01' else ((e+w)/2,e2+R['lowerarm01.'+S]@((w-e)*.5)) if n=='lowerarm02' else (w,w2)
            k=WT[:,bi[b]]; Y+=k[:,None]*((X-p)@Rb.T+q); rest-=k
    return Y+rest[:,None]*X
R={s:pose_rot(avg[s]) for s in avg}
# ---- chia nhỏ một lần (Catmull-Clark)
ren=np.full(len(V),-1); ren[used]=np.arange(len(used)); Q=ren[quads]; nv=len(used)
E0=np.stack([Q,np.roll(Q,-1,1)],2).reshape(-1,2); Es=np.sort(E0,1); U,inv=np.unique(Es,axis=0,return_inverse=True); FE=inv.reshape(-1,4); ne=len(U); nq=len(Q)
def subdiv(P):
    f=P[Q].mean(1); cnt=np.bincount(FE.ravel(),minlength=ne); fs=np.zeros((ne,3)); np.add.at(fs,FE.ravel(),np.repeat(f,4,0)); mid=P[U].mean(1)
    e=np.where((cnt==2)[:,None],(P[U].sum(1)+fs)/4,mid); n=np.bincount(Q.ravel(),minlength=nv)[:,None]; F_=np.zeros((nv,3)); np.add.at(F_,Q.ravel(),np.repeat(f,4,0)); M=np.zeros((nv,3)); m=np.zeros(nv)
    for k in(0,1): np.add.at(M,U[:,k],mid); np.add.at(m,U[:,k],1)
    v=(F_/n+2*M/m[:,None]+(n-3)*P)/n; bd=np.zeros(nv,bool); bd[U[cnt!=2].ravel()]=True; v[bd]=P[bd]; return np.vstack([v,e,f])
SQ=np.stack([np.c_[Q[:,j],nv+FE[:,j],nv+ne+np.arange(nq),nv+FE[:,(j+3)%4]] for j in range(4)],1).reshape(-1,4)
print('sub verts',nv+ne+nq,'open edges',(np.bincount(FE.ravel())==1).sum(),'nonmanifold',(np.bincount(FE.ravel())>2).sum())
# ---- khớp hình nam trung bình lên BodyParts3D rồi lấy tên vùng
d=json.load(open(OUT+'/body.json')); b64=lambda s,t: np.frombuffer(base64.b64decode(s),t); lo,hi=map(np.array,(d['min'],d['max'])); BV=b64(d['pos'],'<u2').reshape(-1,3)/65535*(hi-lo)+lo; BV=np.c_[BV[:,0],BV[:,2],-BV[:,1]]
BF=b64(d['idx'],'<u4').reshape(-1,3); BR=b64(d['reg'],'u1'); names=d['names']; T=BV[BF]; BC=T.mean(1); BN=np.cross(T[:,1]-T[:,0],T[:,2]-T[:,0]); BN/=np.linalg.norm(BN,axis=1)[:,None]+1e-9
X=pose(avg['male'],R['male'])[used]; dom=np.array(B)[WT[used].argmax(1)]
part=np.array([1 if n[:-2] in('lowerarm01','lowerarm02','wrist','upperarm01','upperarm02') or n.startswith(('finger','metacarpal')) else 2 if n.startswith(('upperleg','lowerleg','foot','toe')) else 0 for n in dom])
armR=[i for i,n in enumerate(names) if n.startswith(('brachii','cubiti','antebr','carpi','palma','thenar','hypoth','dorsum_man','digiti_man'))]; legR=[i for i,n in enumerate(names) if n.startswith(('femoris','genus','cruris','sural','tali','calc','dorsum_ped','plant','digiti_ped'))]
BP=np.zeros(len(BR),int); BP[np.isin(BR,armR)]=1; BP[np.isin(BR,legR)]=2; side=lambda x: x[:,0]>0
Y=X.copy(); src=[]; dst=[]; Xa=pose(avg['male'],R['male'])
def mark(b,t,e='head'):
    for s in(1,-1): src.append(joint(Xa,b+('.L' if s>0 else '.R'),e)); dst.append(np.array(t)*[s,1,1])
c=lambda n,f=lambda v:np.ones(len(v),bool): (lambda v:v[f(v)].mean(0))(bone(n)); fem=bone('femL'); tib=bone('tibL')
mark('upperarm01',SH); mark('lowerarm01',EL); mark('wrist',WR); mark('finger3-1',K3); mark('finger2-1',c('mc3L',lambda v:v[:,1]<738)+[27,8,0]); mark('finger5-1',c('mc5L',lambda v:v[:,1]<750))
mark('upperleg01',fem[(fem[:,0]<62)&(fem[:,1]>790)].mean(0)); mark('lowerleg01',fem[fem[:,1]<425].mean(0)); mark('foot',c('talL')); mark('toe1-1',c('mt1L',lambda v:v[:,2]>165)); mark('toe5-1',c('mt5L',lambda v:v[:,2]>145))
eyeL=Xa[eyes[0]].mean(0)
for s in(1,-1): src.append(eyeL*[s,1,1]); dst.append(np.array([28*s,1527,158]))
ti=X[:,1].argmax(); src.append(X[ti]); dst.append(BV[BV[:,1].argmax()])
src,dst=np.array(src),np.array(dst); r=lambda a,b: np.linalg.norm(a[:,None]-b[None],axis=2); n=len(src)
A=np.block([[r(src,src),np.c_[np.ones(n),src]],[np.c_[np.ones(n),src].T,np.zeros((4,4))]]); C=np.linalg.solve(A+1e-6*np.eye(n+4)*0,np.vstack([dst,np.zeros((4,3))])); Y=r(X,src)@C[:n]+np.c_[np.ones(len(X)),X]@C[n:]
ij=U; Lp=sp.coo_matrix((np.ones(2*ne),(np.r_[ij[:,0],ij[:,1]],np.r_[ij[:,1],ij[:,0]])),shape=(nv,nv)).tocsr(); Lp=sp.diags(np.asarray(Lp.sum(1)).ravel())-Lp
def normals(P):
    n=np.zeros_like(P); f=np.cross(P[Q[:,2]]-P[Q[:,0]],P[Q[:,3]]-P[Q[:,1]]); [np.add.at(n,Q[:,k],f) for k in range(4)]; return n/(np.linalg.norm(n,axis=1)[:,None]+1e-9)
UG=names.index('urogenitalis')
def closest(P,N,pt,k=12):
    idx=np.zeros(len(P),int); ds=np.zeros(len(P))
    for a in range(3):
        for s in(True,False):
            m=(pt==a)&((P[:,0]>0)==s)
            if not m.any(): continue
            t=np.flatnonzero(((BP==a)|((BP==0)&(a==2))|((BP==2)&(a==0))|((BP==0)&(a==1)&(BC[:,1]>1150))|((BP==1)&(a==0)&(BC[:,1]>1150)))&((a!=2)|(BR!=UG))&((BC[:,0]>-8) if s else (BC[:,0]<8))); D,I=cKDTree(BC[t]).query(P[m],k=k)
            cost=D+40*(1-np.einsum('ijk,ik->ij',BN[t][I],N[m])); j=cost.argmin(1); idx[m]=t[I[np.arange(len(j)),j]]; ds[m]=D[np.arange(len(j)),j]
    return idx,ds
for it,al in enumerate([60,60,30,30,12,12,5,5,2,2]):
    N=normals(Y); i,D=closest(Y,N,part); w=(D<60)&(np.einsum('ij,ij->i',BN[i],N)>.3); Wd=sp.diags(w.astype(float)); lu=splu((Wd+al*Lp.T@Lp).tocsc()+1e-6*sp.eye(nv).tocsc()); Y=Y+lu.solve(w[:,None]*(BC[i]-Y))
print('sai lệch khớp mm',np.percentile(D,[50,90,99]).round(1))
S=subdiv(Y); q=S[SQ]; QC=q.mean(1); QN=np.cross(q[:,2]-q[:,0],q[:,3]-q[:,1]); QN/=np.linalg.norm(QN,axis=1)[:,None]+1e-9; qp=np.repeat(part[Q[:,0]],4)
i,_=closest(QC,QN,qp); lab=BR[i].copy()
# ngón tay, ngón chân: theo xương của MakeHuman
ID={n:i for i,n in enumerate(names)}; vq=Q.reshape(-1)          # mỗi ô con thuộc về một đỉnh gốc
dq=dom[vq]; fing=np.array([n.startswith('finger') and not n.startswith('finger1-1') for n in dq]); toe=np.array([n.startswith('toe') for n in dq])
handq=np.array([n.startswith(('wrist','metacarpal','finger1-1')) for n in dq])
ear=np.zeros(len(V),bool)
for s in 'lr':
    t=np.linalg.norm(target(f'ears/{s}-ear-wing-incr'),axis=1); ear|=t>.3*t.max()
earq=ear[used][vq]; XQ=np.repeat(X[Q].mean(1),4,0)
for s in(1,-1):      # gồm cả lỗ tai
    m=earq&(XQ[:,0]*s>0); l_,h_=np.percentile(XQ[m],[0,100],axis=0); g_=(h_-l_)*.22; earq|=(XQ[:,0]*s>40)&(XQ[:,1]>l_[1]+g_[1])&(XQ[:,1]<h_[1]-g_[1])&(XQ[:,2]>l_[2]+g_[2])&(XQ[:,2]<h_[2]-g_[2])
print('khung tai mm',(h_-l_).round())
def fix(lab):
    bad=(lab==ID['digiti_manus'])&~fing; lab[bad]=np.where(QN[bad,2]>0,np.where(QC[bad,0]*np.sign(QC[bad,0])>272,ID['thenar'],ID['palma']),ID['dorsum_manus']); lab[fing]=ID['digiti_manus']
    lab[toe]=ID['digiti_pedis']; bad=(lab==ID['digiti_pedis'])&~toe; lab[bad]=np.where(QN[bad,1]<-.4,ID['plantaris'],ID['dorsum_pedis'])
    lab[(lab==ID['auricularis'])&~earq]=ID['temporalis']; lab[earq]=ID['auricularis']; return lab
fix(lab); print('tai',earq.sum())
import collections
for k in range(4):  # làm mượt nhãn
    adj=collections.defaultdict(list)
    if k==0:
        e=np.sort(np.stack([SQ,np.roll(SQ,-1,1)],2).reshape(-1,2),1); key=e[:,0].astype(np.int64)*10**6+e[:,1]; o=np.argsort(key,kind='stable'); same=np.flatnonzero(key[o][1:]==key[o][:-1]); a,b=o[same]//4,o[same+1]//4; nn=len(SQ); G=sp.coo_matrix((np.ones(2*len(a)),(np.r_[a,b],np.r_[b,a])),shape=(nn,nn)).tocsr()+1.5*sp.eye(nn)
    H=sp.coo_matrix((np.ones(nn),(np.arange(nn),lab)),shape=(nn,len(names))).tocsr(); lab=fix(np.asarray((G@H).argmax(1)).ravel().astype('u1'))
print('vùng có mặt',len(np.unique(lab)),'/',len(names),[names[k] for k in set(range(len(names)))-set(lab)])
# ---- ghi dữ liệu
b=lambda x: base64.b64encode(x.tobytes()).decode(); keep=np.r_[used,eyes[0],eyes[1]]
# khung xương rút gọn cho cử động: xương MakeHuman -> khớp của trang
def bone_of(n):
    n,s=(n[:-2],n[-1]) if n[-2:] in('.L','.R') else (n,'')
    if n in('root','spine05','pelvis'): return 'hips'
    if n in('spine04','spine03'): return 'spine'
    if n in('spine02','spine01','breast'): return 'chest'
    if n in('neck01','neck02'): return 'neck'
    if n in('clavicle','shoulder01'): return 'clav'+s
    for k,v in dict(upperarm='uarm',lowerarm01='farm',lowerarm02='twist',wrist='hand',metacarpal='hand',upperleg='thigh',lowerleg='shin',foot='foot',toe='toes').items():
        if n.startswith(k): return v+s
    if n.startswith('finger'): return 'f'+n[6]+n[8]+s
    return 'head'
HEAD=dict(hips='spine05',spine='spine04',chest='spine02',neck='neck01',head='neck03',clav='clavicle',uarm='upperarm01',farm='lowerarm01',twist='lowerarm02',hand='wrist',thigh='upperleg01',shin='lowerleg01',foot='foot',toes='toe1-1')
PAR=dict(hips='',spine='hips',chest='spine',neck='chest',head='neck',clav='chest',uarm='clav',farm='uarm',twist='farm',hand='twist',thigh='hips',shin='thigh',foot='shin',toes='foot')
J=['hips','spine','chest','neck','head']
for s_ in 'LR': J+=[k+s_ for k in('clav','uarm','farm','twist','hand')]+[f'f{f}{k}{s_}' for f in range(1,6) for k in(1,2,3)]+[k+s_ for k in('thigh','shin','foot','toes')]
def par(j):
    if j[0]=='f' and j[1].isdigit(): return 'hand'+j[-1] if j[2]=='1' else j[:2]+str(int(j[2])-1)+j[-1]
    k,s_=(j[:-1],j[-1]) if j[-1] in 'LR' else (j,''); p=PAR[k]; return p+s_ if p+s_ in J else p
def head(j):
    if j[0]=='f' and j[1].isdigit(): return f'finger{j[1]}-{j[2]}.{j[-1]}'
    k,s_=(j[:-1],'.'+j[-1]) if j[-1] in 'LR' else (j,''); return HEAD[k]+s_
JW=np.zeros((nv,len(J)))
for k,n in enumerate(B): JW[:,J.index(bone_of(n))]+=WT[used,k]
SW=np.vstack([JW,JW[U].mean(1),JW[Q].mean(1)]); top=np.argsort(-SW,1)[:,:4]; tw=np.take_along_axis(SW,top,1); tw/=tw.sum(1,keepdims=True); tw=np.floor(tw*255).astype(int); tw[:,0]+=255-tw.sum(1)
json.dump(dict(joints=J,parent=[J.index(par(j)) if par(j) else -1 for j in J],idx=b(top.astype('u1')),wt=b(tw.astype('u1'))),open(OUT+'/rig.json','w'))
# đồ thể thao: hàm có dấu (mm, dương là có vải) trên các đỉnh gốc. Bề mặt dưới vải được làm trơn và nới ra, không giữ hình chi tiết bên dưới.
arm=sum(JW[:,J.index(k+s_)] for k in('uarm','farm','twist','hand') for s_ in 'LR')+sum(JW[:,k] for k,j in enumerate(J) if j[0]=='f' and j[1].isdigit())
smooth=lambda x,a,b_: (lambda t:t*t*(3-2*t))(np.clip((x-a)/(b_-a),0,1))
adj=sp.coo_matrix((np.ones(2*ne),(np.r_[U[:,0],U[:,1]],np.r_[U[:,1],U[:,0]])),shape=(nv,nv)).tocsr(); Av=sp.diags(1/np.asarray(adj.sum(1)).ravel())@adj
def clothing(s,Xp):     # trả về: vải, áo, trọng số làm trơn, phần cần làm trơn thêm, độ nới (mm)
    X=Xp[used]; x,y,z=X.T; j=lambda n:joint(Xp,n); hip,knee=j('upperleg01.L')[1],j('lowerleg01.L')[1]
    f=np.minimum(hip+92-y,y-(hip-.76*(hip-knee))); f[arm>.5]=-60; f=np.minimum(f,(.5-arm)*120); shirt=np.full(nv,-60.)
    ease=8+9*smooth(hip-.35*(hip-knee)-y,0,120); ease*=1-.75*np.exp(-(x/38)**2)
    if True:
        n=j('neck01'); a,b_=j('upperarm01.L'),j('lowerarm01.L'); L_=np.linalg.norm(b_-a); t=(np.c_[abs(x),y,z]-a)@(b_-a)/L_
        sleeve=np.where(arm<.5,60,.62*L_-t); neck=np.sqrt(x**2+(y-n[1]-14)**2+(.6*(z-n[2]))**2)-88
        shirt=np.minimum(sleeve,y-(hip+28)); up=np.minimum.reduce([sleeve,neck,n[1]+25-y,y-(hip+28)]); f=np.maximum(f,up)
        k=smooth(y,hip+15,hip+45)*(arm<.5); ease=np.where(shirt>0,11-3*smooth(y,j('spine01')[1],n[1]),ease); ease=np.where(arm>=.5,6+5*smooth(t,.2*L_,.6*L_),ease)
    crotch=np.exp(-(x/45)**2)*smooth(hip+60-y,0,60)*(f>0)
    crotch=np.maximum(crotch,.95*smooth(f,0,30)*k)
    # chỗ có nhiều nếp nhỏ dưới áo: thay bằng mặt trơn nối với xung quanh
    fill=np.zeros(nv,bool); um=names.index('umbilicalis'); front=normals(X)[:,2]>-.2
    for g in(1,-1):
        m=(x*g>30)&(y>j('spine02')[1])&(y<(j('spine01')[1]+j('neck01')[1])/2)&(arm<.3); a_=X[np.flatnonzero(m)[z[m].argmax()]]; fill|=(np.linalg.norm((X-a_)[:,:2],axis=1)<72)&front&(arm<.3)
    vq_=np.zeros(nv,bool); vq_[Q.reshape(-1)[lab==um]]=True; yc=y[vq_].mean(); fill|=(abs(x)<34)&(abs(y-yc)<45)&front
    return f,shirt,smooth(f,-4,22),crotch,ease,fill
def dress(D,w,c,fill):       # tuyến tính, áp cho hình gốc và mọi độ lệch
    P=D.copy(); w=w[:,None]; i=np.flatnonzero(fill); o=np.flatnonzero(~fill); B2=(Av-sp.eye(nv)).tocsr()[i]; P[i]=splu(B2[:,i].tocsc()).solve(-(B2[:,o]@P[o]))
    for _ in range(14): P+=.5*w*(Av@P-P); P-=.52*w*(Av@P-P)
    for _ in range(5): P+=.5*w*(Av@P-P)
    for _ in range(45): P+=.5*c[:,None]*(Av@P-P)
    return P
for s in('female','male'):
    base=pose(avg[s],R[s]); D={}
    for r_ in('african','asian','caucasian'): D[r_]=V+target(f'macrodetails/{r_}-{s}-young')-avg[s]
    for m in('min','average','max'):
        for w_ in('min','average','max'):
            if (m,w_)!=('average','average'): D[f'{m}-{w_}']=target(f'macrodetails/universal-{s}-young-{m}muscle-{w_}weight')
    for h in('min','max'): D[h+'height']=target(f'macrodetails/height/{s}-young-averagemuscle-averageweight-{h}height')
    # pose() tuyến tính thuần nhất: pose(X+d)=pose(X)+pose(d)
    out={k:pose(v,R[s])[keep] for k,v in D.items()}; P=base[keep]; sc=.05
    f,shirt,w,c,ease,fill=clothing(s,base); JP=lambda X: np.array([joint(X,head(j)) for j in J]); PJ={k:JP(pose(v,R[s])) for k,v in D.items()}
    for k in out: out[k]=np.vstack([dress(out[k][:nv],w,c,fill),out[k][nv:],PJ[k]])
    P0=dress(P[:nv],w,c,fill); P=np.vstack([P0+normals(P0)*((Av@Av@ease)*smooth(f,-2,8))[:,None],P[nv:],JP(base)])
    m=max(abs(x).max() for x in [P-P.mean(0),*out.values()]); assert m/sc<32767,m
    json.dump(dict(scale=sc,center=P.mean(0).tolist(),nv=nv,ne=ne,eye=[len(eyes[0]),len(eyes[1])],names=names,pos=b(np.round((P-P.mean(0))/sc).astype('<i2')),quad=b(Q.astype('<u2')),edge=b(U.astype('<u2')),fe=b(FE.astype('<u2')),reg=b(lab.astype('u1')),
        shirt=b(np.clip(shirt*2,-127,127).round().astype('i1')),cloth=b(np.clip(f*2,-127,127).round().astype('i1')),morph={k:b(np.round(v/sc).astype('<i2')) for k,v in out.items()}),open(f'{OUT}/{s}.json','w'))
    def stat(X):
        Z=subdiv(X[:nv]); t=np.vstack([SQ[:,[0,1,2]],SQ[:,[0,2,3]]]); T_=Z[t]; return round(np.ptp(Z[:,1])),round(np.einsum('ij,ij->',T_[:,0],np.cross(T_[:,1],T_[:,2]))/6e6,1)
    print(s,'cao mm, lít:',stat(P),{k:stat(P+v) for k,v in out.items()})
    np.savez(f'{W}/mh_{s}.npz',v=subdiv(P[:nv]),q=SQ,r=lab)
np.savez(f'{W}/mh_fit.npz',v=S,q=SQ,r=lab)
