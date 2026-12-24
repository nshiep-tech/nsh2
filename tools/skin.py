import trimesh,numpy as np,json,fast_simplification as fs
from scipy import ndimage as nd
S='kevin-mattheus-moerman/bodyparts3d/assets/BodyParts3D_data/stl/'

from trimesh.graph import connected_component_labels as cl
def big(m):
    L=cl(m.face_adjacency,len(m.faces));A=np.bincount(L,m.area_faces);print('comps',len(A),np.sort(A)[-4:].round())
    m=trimesh.Trimesh(m.vertices,m.faces[L==A.argmax()],process=False);m.remove_unreferenced_vertices();return m
m=trimesh.load('bp/FMA7163.stl');c=max(m.split(only_watertight=False),key=lambda x:len(x.faces))
h=2.0;lo=c.bounds[0]-12;sh=np.ceil((c.bounds[1]+12-lo)/h).astype(int)
t=c.triangles;R=np.random.default_rng(0);occ=np.zeros(sh,bool)
for k in range(12):
    r=R.dirichlet([1,1,1],len(t)) if k else np.full((len(t),3),1/3)
    q=((np.einsum('ij,ijk->ik',r,t)-lo)/h).astype(int);occ[tuple(q.T)]=True
d=nd.distance_transform_edt(~occ)          # voxels to surface
lab,_=nd.label(d>2.5);out=lab==lab[0,0,0]  # plug nostrils etc < ~10 mm
reach=nd.distance_transform_edt(~out)<4.2
n=c.face_normals;q=((c.triangles_center+n*3-lo)/h).astype(int);keep=reach[tuple(q.T)]
f=c.faces[keep];o=trimesh.Trimesh(c.vertices,f,process=False);o.remove_unreferenced_vertices()
o=big(o);print('outer',len(o.faces),o.area/1e6)
v,f=fs.simplify(o.vertices.astype('f4'),o.faces.astype('i4'),target_count=110000,agg=4)
s=trimesh.Trimesh(v,f);s=big(s);print('dec',len(s.vertices),len(s.faces),s.bounds,s.area/1e6)
from scipy.spatial import cKDTree
T=cKDTree(o.vertices);print('dev',np.percentile(T.query(s.vertices)[0],[50,95,99.9]))
np.savez('skin.npz',v=s.vertices.astype('f4'),f=s.faces.astype('i4'))
