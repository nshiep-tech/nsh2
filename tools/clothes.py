"""Mặc quần đùi thể thao cho hình nam MRI (data/body.json): làm trơn và nới bề mặt dưới vải, ghi thêm 'cloth' (0,5 mm, dương là có vải).
Chạy sau tools/regions.py và tools/makehuman.py: python3 tools/clothes.py <thư mục có bones/> data/body.json <tệp ra>"""
import sys, json, base64, numpy as np, scipy.sparse as sp
W, SRC, OUT = sys.argv[1:4]
d = json.load(open(SRC)); de = lambda k, t: np.frombuffer(base64.b64decode(d[k]), t); lo, hi = np.array(d['min']), np.array(d['max'])
V = de('pos', '<u2').reshape(-1, 3)/65535*(hi-lo)+lo; F = de('idx', '<u4').reshape(-1, 3).astype(int); R = de('reg', 'u1'); n = len(V)
fem = np.load(W+'/bones/femL.npz')['v']; hip = fem[(fem[:,0] < 62) & (fem[:,2] > 790)].mean(0)[2]; knee = fem[fem[:,2] < 425].mean(0)[2]
arm = np.isin(R, [i for i, k in enumerate(d['names']) if k.startswith(('brachii', 'cubiti', 'antebr', 'carpi', 'palma', 'thenar', 'hypoth', 'dorsum_man', 'digiti_man'))])
av = np.zeros(n, bool); av[F[arm].ravel()] = True
z = V[:,2]; f = np.minimum(hip+92-z, z-(hip-.6*(hip-knee))); f[av] = -60
S = lambda x, a, b: (lambda t: t*t*(3-2*t))(np.clip((x-a)/(b-a), 0, 1))
E = np.unique(np.sort(np.stack([F, np.roll(F, -1, 1)], 2).reshape(-1, 2), 1), axis=0); A = sp.coo_matrix((np.ones(2*len(E)), (np.r_[E[:,0], E[:,1]], np.r_[E[:,1], E[:,0]])), shape=(n, n)).tocsr(); A = sp.diags(1/np.asarray(A.sum(1)).ravel())@A
P = V.copy(); w = S(f, -4, 22)[:,None]
from scipy.sparse.linalg import splu        # phần giữa: thay bằng mặt trơn nối với xung quanh
i = np.flatnonzero((np.abs(V[:,0]) < 62) & (z < hip+45) & (z > hip-125) & (f > 0)); o = np.setdiff1d(np.arange(n), i); L = A-sp.eye(n); L = (L@L).tocsr()[i]
P[i] = splu(L[:,i].tocsc()).solve(-(L[:,o]@V[o]))
for _ in range(60): P += .5*w*(A@P-P); P -= .52*w*(A@P-P)
for _ in range(25): P += .5*w*(A@P-P)
N = np.zeros((n, 3)); q = np.cross(P[F[:,1]]-P[F[:,0]], P[F[:,2]]-P[F[:,0]])
for k in range(3): np.add.at(N, F[:,k], q)
N /= np.linalg.norm(N, axis=1)[:,None]+1e-9; P += 5*S(f, -2, 8)[:,None]*N
m = np.zeros((n, 1)); m[i] = 1
for _ in range(150): P += .5*m*(A@P-P)
# mặt trước: bỏ hẳn phần lưới cũ, đan lại một mảnh vải trơn nối với xung quanh
from scipy.interpolate import RBFInterpolator
from scipy.spatial import Delaunay, cKDTree
def inside(p, L):       # điểm nằm trong đa giác L
    a, b = L, np.roll(L, -1, 0); x, y = p[:,0:1], p[:,1:2]; c = (a[:,1] > y) != (b[:,1] > y); dy = np.where(b[:,1] == a[:,1], 1e-9, b[:,1]-a[:,1]); return (c & (x < (b[:,0]-a[:,0])*(y-a[:,1])/dy+a[:,0])).sum(1) % 2 == 1
t = m[:,0] > 0; mid = np.median(P[t,1]); cr = P[t & (np.abs(P[:,0]) < 8), 2].min(); J = (np.abs(P[:,0]) < 62) & (P[:,1] < mid) & (P[:,2] > cr+12) & (P[:,2] < hip+48) & (f > 0)
cut = J[F].any(1); C = P[F].mean(1)
for _ in range(3):      # lấy cả những mảnh nhỏ bị cô lập bên trong
    e = np.sort(np.stack([F, np.roll(F, -1, 1)], 2).reshape(-1, 2), 1); key = e[:,0]*n+e[:,1]; fi = np.repeat(np.arange(len(F)), 3); k = np.argsort(key, kind='stable'); same = np.flatnonzero(key[k][1:] == key[k][:-1]); a_, b_ = fi[k[same]], fi[k[same+1]]
    G = sp.coo_matrix((np.ones(2*len(a_)), (np.r_[a_, b_], np.r_[b_, a_])), shape=(len(F),)*2).tocsr(); keep = np.flatnonzero(~cut); nc, lb = sp.csgraph.connected_components(G[keep][:,keep]); big = np.bincount(lb).argmax(); cut[keep[(lb != big) & (np.abs(C[keep,0]) < 70) & (C[keep,1] < mid+20) & (C[keep,2] > cr) & (C[keep,2] < hip+60)]] = True
eh = (~cut[a_]) != (~cut[b_]); be = e[k[same]][eh]; nb = {}
for a, b in be: nb.setdefault(a, []).append(b); nb.setdefault(b, []).append(a)
loops, seen = [], set()
for q0 in nb:
    if q0 in seen: continue
    l = [q0]; seen.add(q0)
    while True:
        nx = [x for x in nb[l[-1]] if x not in seen]
        if not nx: break
        l.append(nx[0]); seen.add(nx[0])
    loops.append(l)
loops.sort(key=len); B = np.array(loops[-1]); print('đường viền', [len(l) for l in loops], 'bậc khác 2:', sum(len(v) != 2 for v in nb.values()))
bp = P[B][:,[0,2]]; gx, gz = np.meshgrid(np.arange(-70, 70, 4.), np.arange(cr, hip+60, 4.)); g = np.c_[gx.ravel(), gz.ravel()]; g = g[inside(g, bp) & (cKDTree(bp).query(g)[0] > 3)]
gy = RBFInterpolator(bp, P[B,1], smoothing=5)(g); D = Delaunay(np.vstack([bp, g])).simplices; q2 = np.vstack([bp, g]); D = D[inside(q2[D].mean(1), bp)]; ids = np.r_[B, n+np.arange(len(g))]; NF = ids[D]
for l in loops[:-1]:     # các lỗ nhỏ còn lại: vá bằng hình quạt
    c0 = len(g); g = np.vstack([g, P[l][:,[0,2]].mean(0)]); gy = np.r_[gy, P[l,1].mean()]; NF = np.vstack([NF, [[l[k], l[(k+1) % len(l)], n+c0] for k in range(len(l))]])
ids = np.r_[B, n+np.arange(len(g))]
oldC, oldR = C[cut], R[cut]; P = np.vstack([P, np.c_[g[:,0], gy, g[:,1]]]); t3 = P[NF]; fl = np.cross(t3[:,1]-t3[:,0], t3[:,2]-t3[:,0])[:,1] > 0; NF[fl] = NF[fl][:,::-1]
NR = oldR[cKDTree(oldC[:,[0,2]]).query(t3.mean(1)[:,[0,2]])[1]]; F = np.vstack([F[~cut], NF]); R = np.r_[R[~cut], NR]; n = len(P); av = np.r_[av, np.zeros(len(g), bool)]
used = np.unique(F); ren = np.full(n, -1); ren[used] = np.arange(len(used)); P = P[used]; av = av[used]; F = ren[F]; n = len(P); new = np.zeros((n, 1)); new[ren[ids[ren[ids] >= 0]]] = 1
E = np.unique(np.sort(np.stack([F, np.roll(F, -1, 1)], 2).reshape(-1, 2), 1), axis=0); A = sp.coo_matrix((np.ones(2*len(E)), (np.r_[E[:,0], E[:,1]], np.r_[E[:,1], E[:,0]])), shape=(n, n)).tocsr(); A = sp.diags(1/np.asarray(A.sum(1)).ravel())@A
for _ in range(5): new = np.maximum(new, A@new)
for _ in range(25): P += .5*np.minimum(new, 1)*(A@P-P)
z = P[:,2]; f = np.minimum(hip+92-z, z-(hip-.6*(hip-knee))); f[av] = -60
lo, hi = P.min(0), P.max(0); b = lambda x: base64.b64encode(x.tobytes()).decode()
d.update(min=lo.tolist(), max=hi.tolist(), pos=b(np.round((P-lo)/(hi-lo)*65535).astype('<u2')), idx=b(F.astype('<u4')), reg=b(R.astype('u1')), cloth=b(np.clip(f*2, -127, 127).round().astype('i1')))
json.dump(d, open(OUT, 'w')); print('đỉnh có vải', (f > 0).sum(), 'hông', hip.round(), 'gối', knee.round())
