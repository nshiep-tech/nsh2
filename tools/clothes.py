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
z = P[:,2]; f = np.minimum(hip+92-z, z-(hip-.6*(hip-knee))); f[av] = -60
lo, hi = P.min(0), P.max(0); b = lambda x: base64.b64encode(x.tobytes()).decode()
d.update(min=lo.tolist(), max=hi.tolist(), pos=b(np.round((P-lo)/(hi-lo)*65535).astype('<u2')), cloth=b(np.clip(f*2, -127, 127).round().astype('i1')))
json.dump(d, open(OUT, 'w')); print('đỉnh có vải', (f > 0).sum(), 'hông', hip.round(), 'gối', knee.round())
