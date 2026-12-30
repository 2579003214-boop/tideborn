"""Clean disconnected chips. Export two topology levels with geometric exposure."""
import argparse,struct,gzip
import numpy as np
from pathlib import Path
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components

PIECES=['sickle','rift','fin','vault','blade','shoulder']
ROOT=Path(__file__).parents[2]

def read(path):
    with open(path,'rb') as f:
        n,m=struct.unpack('<2I',f.read(8))
        vertices=np.fromfile(f,dtype='<f4',count=n*8).reshape(n,8)
        faces=np.fromfile(f,dtype='<u4').reshape(m,3)
    assert np.all(np.isfinite(vertices)) and faces.max()<len(vertices)
    return vertices,faces

def clean(vertices,faces):
    n=len(vertices)
    a,b,c=faces.T
    unit=np.ones(3*len(a),np.uint8)
    e=coo_matrix((unit,(faces.ravel(),np.column_stack([b,c,a]).ravel())),shape=(n,n))
    count,part=connected_components(e,directed=False)
    sizes=np.bincount(part,minlength=count)
    under=np.unique(part[vertices[:,1]<-2.3])
    keep=np.flatnonzero((sizes>129)&np.isin(np.arange(len(sizes)),under))
    keep=np.isin(part,keep)
    convert=np.cumsum(keep)-1
    verts=vertices[keep]
    tris=convert[faces[keep[a]]]
    # There is no camera below the underside of the survey volume.
    active=np.max(verts[tris,1],axis=1)>-8.5
    tris=tris[active]
    used,remap=np.unique(tris.ravel(),return_inverse=True)
    verts=verts[used]
    tris=remap.reshape(-1,3)
    return verts,tris

def lightweight(verts,tris,size):
    q=np.floor(verts[:,:3]/size+.47).astype(np.int32)
    key=((q[:,2]+512)*1024+q[:,1]+512)*1024+q[:,0]+512
    _,inv=np.unique(key,return_inverse=True)
    count=np.bincount(inv)
    clustered=np.array([np.bincount(inv,k)/count for k in verts.T],dtype='f4').T
    clustered[:,3:6]/=np.maximum(1e-8,np.linalg.norm(clustered[:,3:6],axis=1,keepdims=True))
    t=inv[tris]
    a,b,c=t.T
    valid=t[(a!=b)&(b!=c)&(a!=c)]
    _,ix=np.unique(np.sort(valid,axis=1),return_index=True,axis=0)
    t=valid[np.sort(ix)]
    return clustered,t

def facing(v,t):
    a,b,c=[v[p,:3] for p in t.T]
    q=np.cross(b-a,c-a)
    orientation=np.sign(np.sum(q*v[t,3:6].mean(axis=1),axis=1))
    area=np.linalg.norm(q,axis=1)
    return np.average(orientation,weights=area)

def integer_stream(m):
    x=m.astype('i4')
    x=(x<<1)^(x>>31)
    assert x.max()<65536
    x=x.T.ravel()
    return np.r_[x&255,x>>8].astype('u1').tobytes()

def pack(v,t):
    p=np.rint(v[:,:3]*128).astype('i4')
    dp=np.diff(p,axis=0,prepend=0)
    normal=v[:,3:6]
    octa=normal/np.maximum(1.e-8,np.abs(normal).sum(axis=1,keepdims=True))
    lo=octa[:,2]<0
    octa[lo,:2]=(1-np.abs(octa[lo,1::-1]))*np.where(octa[lo,:2]<0,-1,1)
    ao=np.clip(np.rint(v[:,6:]*255),0,255).astype('u1')
    detail=np.column_stack([np.rint(127.5*(octa[:,:2]+1.)).astype('u1'),ao]).T
    dt=t.astype('i4').copy()
    dt[:,1:]-=dt[:,:1]
    dt[1:,0]-=dt[:-1,0].copy()
    verify=facing(v,t)
    assert len(t)>0 and verify>.82,verify
    payload=integer_stream(dp)+detail.tobytes()+integer_stream(dt)
    payload+=bytes(-len(payload)%4)
    return struct.pack('<3I',len(v),len(t),len(payload))+payload

def silhouette(v):
    # Project an occupancy histogram for quick checks on the geological profile.
    samples=v[v[:,2]>-39]
    def count(verts):
        return np.histogram2d(verts[:,1],verts[:,0],bins=(27,75),range=((-3,106),(-85,85)))[0]
    h=count(samples)
    for row in h[::-1]:
        print(''.join(' .+%#'[min(4,int(np.ceil(a*.24)))] for a in row).rstrip())

def main(args):
    chunks=[]
    for piece in PIECES:
        v,t=read(args.input/(piece+'.stone'))
        v,t=clean(v,t)
        if piece in args.show:silhouette(v)
        vc,tc=lightweight(v,t,args.step)
        fine=pack(v,t)
        coarse=pack(vc,tc)
        chunks.extend([fine,coarse])
        print(piece,len(v),len(t),len(tc),'facing',round(facing(v,t),3),
            'open',np.percentile(v[:,6:],(1,15,50,85,99),axis=0).round(2).T.tolist())
    raw=struct.pack('<4I',0x4b434f52,1,len(PIECES),2)+b''.join(chunks)
    compressed=gzip.compress(raw,8,mtime=0)
    assert gzip.decompress(compressed)==raw
    args.out.write_bytes(compressed)
    print(args.out.name,'packed',len(raw),'into',len(compressed))
if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('input',type=Path)
    parser.add_argument('--show',nargs='*',default=[])
    parser.add_argument('--out',type=Path,default=ROOT/'src/assets/skerries.bin')
    parser.add_argument('--step',type=float,default=5.17)
    main(parser.parse_args())
