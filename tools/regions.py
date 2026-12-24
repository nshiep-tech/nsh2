"""Gán mỗi tam giác da vào một vùng giải phẫu bề mặt (tên theo Terminologia Anatomica 2).
Mốc lấy từ xương và cơ trong cùng bộ dữ liệu BodyParts3D. Đơn vị mm; x dương = bên trái cơ thể, y âm = phía trước, z = chiều cao.
Chạy: python3 tools/regions.py <thư mục có skin.npz và bones/> data/body.json"""
import sys, json, base64, numpy as np
from scipy.spatial import cKDTree
W, OUT = sys.argv[1], sys.argv[2]
d = np.load(W+'/skin.npz'); V, F = d['v'].astype(float), d['f']
def pts(*n):
    o = []
    for k in n:
        v = np.load(f'{W}/bones/{k}.npz')['v'].copy(); v[:,0] = abs(v[:,0]); o.append(v)
    return np.vstack(o)
def lerp(t, t0, v0, t1, v1): return v0+(t-t0)/(t1-t0)*(v1-v0)
def classify(V, F):
  P = V[F].mean(1); N = np.cross(V[F[:,1]]-V[F[:,0]], V[F[:,2]]-V[F[:,0]]); N /= np.linalg.norm(N,axis=1)[:,None]+1e-9
  a, y, z = abs(P[:,0]), P[:,1], P[:,2]; na = N[:,0]*np.sign(P[:,0]); ny, nz = N[:,1], N[:,2]
  Q = np.c_[a, y, z]
  def dist(*n): return cKDTree(pts(*n)).query(Q, distance_upper_bound=400)[0]
  R = np.full(len(F), '', dtype='U24')
  def put(name, m): R[(R=='') & m] = name

  dArm = dist('humR','radR','ulnR','mc1R','mc3R','mc5R','pp1R','pp3R','pp5R')
  dTrunk = dist('r9R','r10R','hipR','femR','pecSR','pecAR','sacrum','r12L')
  dDelt = dist('delCR','delAR','delSR'); dPec = dist('pecCR','pecSR'); dTrap = dist('trapDR','trapTR')
  arm = (z<1290) & (a>np.where(z<960, 190, 120)) & (dArm<dTrunk)
  # ---- tay
  mc = np.c_[[dist(f'mc{i}R') for i in range(1,6)]]; pp = np.c_[[dist(f'pp{i}R') for i in range(1,6)]]
  hand = arm & (z<806); front = y < lerp(z, 1045, -72, 818, -118)       # trục cẳng tay
  palm = ny < 0; near = mc.argmin(0)
  finger = hand & (pp.min(0) < mc.min(0)) & np.where(pp.argmin(0)==0, z<772, z < np.where(palm, 712, 730))
  put('digiti_manus', finger)
  put('thenar', hand & palm & (near==0)); put('hypothenar', hand & palm & (near==4))
  put('palma', hand & palm); put('dorsum_manus', hand)
  wr = arm & (z<836); put('carpi_ant', wr & front); put('carpi_post', wr)
  el = arm & (z>1012) & (z<1088); put('cubiti_ant', el & (y<-72)); put('cubiti_post', el)
  fo = arm & (z<=1012); put('antebrachii_ant', fo & front); put('antebrachii_post', fo)
  put('deltoidea', (dDelt<16) & (dDelt<dPec) & (dDelt<dTrap+4) & (a>105) & (z>1205))
  apex = (a>118) & (a<178) & (y>-128) & (y<-18) & (z>1195) & (z<1275)
  put('axillaris', apex & ((arm & (na<-.2)) | (~arm & (na>.2) & (z>1215)) | (nz<-.5)))
  put('brachii_ant', arm & (y<-68)); put('brachii_post', arm)
  # ---- đầu
  skull = {'frontalis':['front'],'parietalis':['pariR'],'occipitalis':['occ'],'temporalis':['tempR'],'mastoidea':['tboneR']}
  D = np.c_[[dist(*b) for b in skull.values()]]; cran = np.array(list(skull))[D.argmin(0)]
  head = z > np.where(y<-95, lerp(y, -180, 1437, -95, 1462), lerp(y, -95, 1462, -25, 1487))
  S = pts('scmR'); zb = np.arange(1330,1511,15); med = np.interp(z, zb+7, [np.percentile(S[(S[:,2]>=q)&(S[:,2]<q+15),0],8) for q in zb]) + 3
  put('suprahyoidea', (a<52) & (nz<-.6) & (y<-100) & (y>-180) & (z<1450) & (z>1425))
  face = head & (y < -128) & (z < 1548)
  put('auricularis', head & (a>66) & (y>-105) & (y<-58) & (z>1490) & (z<1562))
  put('orbitalis', face & (((a-30)/21)**2+((z-1528)/16)**2 < 1))
  put('nasalis', face & (a < lerp(z, 1545, 9, 1492, 21)) & (z>1489) & (z<1546))
  put('oralis', face & (a<29) & (z>1456) & (z<=1489)); put('mentalis', face & (a<25) & (z<=1456))
  put('zygomatica', head & (z<1545) & (z>1494) & (a>38) & (y<-112))
  put('infraorbitalis', face & (a<=42) & (z>1489) & (z<1520))
  put('parotideomasseterica', head & (z<1545) & (y<-88) & (y>=-138) & (D[3]>8))
  put('buccalis', head & (z<1500) & (y<-128))
  for n in skull: put(n, head & (cran==n))
  # ---- cổ
  scm = dist('scmR'); clav = np.interp(a, [0,12,60,110,150], [1343,1346,1352,1362,1370])
  post = dTrap < 14
  neck = ~head & (z > np.where(y<-75, clav, 1393))
  put('colli_post', neck & post & (z>1393) & (y>-85)); put('suprahyoidea', neck & (y<-95) & (z>1438) & (a<med+6)); put('colli_ant', neck & (y<-95) & (a<med)); put('sternocleidomastoidea', neck & (scm<13) & (y<-55))
  put('colli_ant', neck & (a<45) & (y<-100)); put('colli_lat', neck & (a<140) & (y<-52))
  # ---- lưng và mông
  back = (y > -72) & (z>930)
  put('vertebralis', back & (a<36) & (ny>0)); put('sacralis', (y>-40) & (z<=936) & (z>815) & (a < lerp(z, 936, 58, 800, 14)))
  put('scapularis', back & (z>=1202)); put('infrascapularis', back & (z>=1070)); crest = np.interp(a, [0,60,100,170], [936,958,962,935]); put('lumbalis', back & (z>=crest))
  leg = z < 830
  
  put('glutea', (z>722) & (z<=crest) & (y>-62)); put('coxalis', (z>745) & (z<=crest) & (a>118) & (y>-118))
  # ---- ngực và bụng
  costal = np.interp(a, [0,14,45,80,115,140], [1178,1172,1125,1080,1040,1026])
  th = (z>costal) & (z<1400)
  put('thoracis_lat', th & (a>112) & (y>-128) & (z<1262)); put('presternalis', th & (a<27))
  put('infraclavicularis', th & (z>1302) & (a>72)); put('mammaria', th & (((a-92)/44)**2+((z-1222)/42)**2 < 1))
  put('pectoralis', th & (z>1185)); put('inframammaria', th)
  lig = np.interp(a, [0,22,118,170], [812,822,904,915]); ab = z>lig      # dây chằng bẹn
  put('hypochondriaca', ab & (z>1025) & (a>=80)); put('epigastrica', ab & (z>1025))
  put('umbilicalis', ab & (z>950) & (a<80)); put('abdominis_lat', ab & (z>950))
  put('hypogastrica', ab & (a<62)); put('inguinalis', ab)
  put('urogenitalis', (a<46) & (z>680) & (y<-118) & (z<830) & ((a<30) | (y<-160))); put('urogenitalis', (a<14) & (z>705) & (z<830))
  # ---- chân
  fr = y < np.interp(z, [60,400,840], [-66,-78,-82])
  toe = np.c_[[dist(f'tp{i}R') for i in range(1,6)]].min(0); mt = dist('mt1R','mt2R','mt3R','mt4R','mt5R'); foot = z<62
  put('digiti_pedis', foot & (toe<mt) & (y < np.interp(a, [60,95,140], [-194,-196,-166])))
  put('plantaris', foot & (nz<-.55) & (z<30) & (y<-50)); put('calcanea', foot & (y>-50)); put('dorsum_pedis', foot & (y<-92)); put('calcanea', foot & (z<32) & (y>-70))
  an = z<105; put('tali_ant', an & fr); put('tali_post', an)
  kn = (z>372) & (z<458); put('genus_ant', kn & fr); put('genus_post', kn)
  lo = z<=372; put('cruris_ant', lo & fr); put('suralis', lo & (z>205)); put('cruris_post', lo)
  put('trigonum_femorale', fr & (ny<-.1) & (z > np.interp(a, [30,75,118], [800,690,900])) & (a<118) & (a > 24))
  put('femoris_ant', fr); put('femoris_post', leg)
  return R
def refine(V, F, R, m):
    """Chia nhỏ cạnh dài hơn m quanh ranh giới vùng, để đường ranh mịn. Không đổi hình dạng."""
    E = np.sort(F[:,[[0,1],[1,2],[2,0]]], axis=2).reshape(-1,2); U, inv = np.unique(E, axis=0, return_inverse=True); inv = inv.reshape(-1,3)
    n = np.unique(R, return_inverse=True)[1]; lo = np.full(len(V), 999); hi = np.full(len(V), -1)
    for k in range(3): np.minimum.at(lo, F[:,k], n); np.maximum.at(hi, F[:,k], n)
    mix = (lo != hi)[F].any(1); L = np.linalg.norm(V[U[:,0]]-V[U[:,1]], axis=1)
    mk = np.zeros(len(U), bool); mk[inv[mix].ravel()] = True; mk &= L > m
    new = np.full(len(U), -1); new[mk] = len(V)+np.arange(mk.sum()); V2 = np.vstack([V, V[U[mk]].mean(1)]); M = new[inv]; out = [F[(M<0).all(1)]]
    for r in range(3):
        f = np.roll(F, -r, 1); e = np.roll(M, -r, 1); A,B,C = f.T; x,yy,w = e.T
        q = (x>=0)&(yy<0)&(w<0); out += [np.c_[A,x,C][q], np.c_[x,B,C][q]]
        q = (x>=0)&(yy>=0)&(w<0); out += [np.c_[A,x,C][q], np.c_[x,yy,C][q], np.c_[x,B,yy][q]]
    x,yy,w = M.T; q = (M>=0).all(1); A,B,C = F.T
    out += [np.c_[A,x,w][q], np.c_[x,B,yy][q], np.c_[w,yy,C][q], np.c_[x,yy,w][q]]
    return V2, np.vstack(out)
R = classify(V, F)
for m in (12, 6):
    V, F = refine(V, F, R, m); R = classify(V, F); print(len(V), len(F))
print('chưa gán', (R=='').sum()); names = sorted(set(R)); 
A = np.linalg.norm(np.cross(V[F[:,1]]-V[F[:,0]], V[F[:,2]]-V[F[:,0]]),axis=1)/2
for n in names: print(f'{n:22s}{(R==n).sum():7d}{A[R==n].sum()/100:9.0f} cm2')
lo, hi = V.min(0), V.max(0); b = lambda x: base64.b64encode(x.tobytes()).decode()
json.dump(dict(min=lo.tolist(), max=hi.tolist(), names=names, pos=b(np.round((V-lo)/(hi-lo)*65535).astype('<u2')), idx=b(F.astype('<u4')),
    reg=b(np.searchsorted(names, R).astype('u1'))), open(OUT,'w'))
