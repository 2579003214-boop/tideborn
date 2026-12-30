"""Compact the current into metric world positions sampled over time.
A conservative union of all camera frusta is optional. Whole tracks
are kept to preserve the individual identities across all cuts.
"""
import sys, pathlib, struct, gzip, math
import numpy as np
from scipy.ndimage import gaussian_filter1d
from pathlib import Path

def unpack(path):
    with Path(path).open('rb') as f:
        n,nf,first,rate=struct.unpack('<iifi',f.read(16))
        bio=np.fromfile(f,'<f4',n*6).reshape(n,6)
        data=np.fromfile(f,'<f4').reshape(nf,n,7)
    print(n,'swimmers',nf,'samples @',rate,'fps from t',first)
    return first,rate,bio,data
def rms(a):return np.sqrt(np.square(a).sum(-1))
def norm(a):return a/(1e-7+rms(a)[...,None])
def dot(a,b):return (a*b).sum(-1)
def q(a):return np.quantile(a,[0,.05,.5,.95,.99,.999,1]).round(5)
def survey(cam,first,rate,bio,data):
    fish=np.zeros(len(bio),bool)
    active=cam[(cam[:,0]>=0)&(cam[:,0]<4.57)]
    arc=[]
    for row in active:
        t=row[0]
        idx=round((t-first)*rate)
        p=data[idx,:,:3]
        w,u,v=row[4:13].reshape(3,3)
        eye=row[1:4]
        delta=p-eye
        z=delta@w
        hx=z*row[13]*2.32
        hy=z*row[13]
        x=delta@u
        y=delta@v
        margin=bio[:,0]*1.16+.516
        visible=(z>-.7)&(np.abs(x)<hx+margin)&(np.abs(y)<hy+margin)
        fish|=visible
        visible=(z>.1)&(np.abs(x)<hx)&(np.abs(y)<hy)
        seed=row[14:17]-eye
        s=seed@w
        radius=row[17]
        a=seed/s
        middle=(z>.01)&(z<s)
        gap=delta-z[:,None]*a
        axes=data[idx,:,3:6]
        d=axes-(axes@w)[:,None]*a
        parameter=np.clip(dot(d,-gap)/(1.e-8+dot(d,d)),bio[:,0]*-.39,bio[:,0]*.39)
        sep=rms(gap+d*parameter[:,None])-bio[:,0]*.099-radius*np.maximum(0,z/s)
        nearest=np.min(sep[middle],initial=99)
        rel=bio[visible,0]/np.maximum(.01,2.*hy[visible])
        if idx%6==0:
            print(f'{t:6.2f}  n={visible.sum():5d} largest {np.max(rel):6.3f}   near {np.sum(rel>.121):4d}   mid {np.sum(rel>.064):4d}   far {np.sum(rel>.029):5d} seed gap {nearest:.3f}')
        arc.append((t,nearest,np.sum(sep[middle]<0)))
    a=np.array(arc)
    print('seed occlusions',int(np.sum(a[:,1]<0)),'worst',a[np.argmin(a[:,1])])
    print('tracks',fish.sum(),'of',len(fish))
    return fish

def encode(pth,out,cam=None,hz=12,smooth=.553,quantum=2048):
    first,rate,bio,data=unpack(pth)
    if cam:
        fish=survey(np.loadtxt(cam,dtype=np.float32),first,rate,bio,data)
        bio=bio[fish]
        data=data[:,fish]
    step=rate//hz
    assert step*hz==rate
    p=gaussian_filter1d(data[:,:,:3].astype(np.float32),smooth,axis=0,mode='nearest')
    p=p[::step]
    pos=np.rint(p*quantum).astype(np.int32)
    assert np.max(np.abs(pos))<32767
    if step==2:
        prev=np.r_[p[0:1],p[:-2]]
        following=np.r_[p[2:],p[-1:]]
        mid=.5625*(p[:-1]+p[1:])-.0625*(prev+following)
        print('Hermite deviation (mm)',q(rms(data[3:-2:2,:,:3]-mid[1:-1])*1000))
    prev=p[1:-1]-p[:-2]
    next=p[2:]-p[1:-1]
    orientation=norm(next*.312+prev*.688)
    angle=np.arccos(np.clip(dot(orientation,data[step:-step:step,:,3:6]),-1.,1.))*180/math.pi
    print('direction deviation (deg)',q(angle))
    print('pitch',q(orientation[:,:,1]))
    tail=np.diff(pos,2,axis=0)
    print('second differences',q(tail))
    residual=np.empty_like(pos)
    residual[:1]=pos[:1]
    residual[1]=pos[1]-pos[0]
    residual[2:]=tail
    z=((residual<<1)^(residual>>31)).astype('<u2')
    samples=z.transpose(1,0,2).copy().view('u1').reshape(-1,2).T.copy()
    m=bio.copy()
    m[:,0]*=1.82
    m[:,1]/=math.tau
    m[:,3]=m[:,3]*.5+.5
    m[:,4]=m[:,4]-.5
    m[:,5]/=3.
    appearance=np.clip(np.rint(m*255),0,255).astype('u1')
    a=struct.pack('<iiiiff',0x53494c56,len(bio),len(p),hz,first,1/quantum)
    raw=a+appearance.T.tobytes()+samples.tobytes()
    encoded=gzip.compress(raw,compresslevel=8,mtime=0)
    print('encoded',len(encoded),'bytes raw',len(raw))
    Path(out).write_bytes(encoded)
if __name__=='__main__':
    encode(sys.argv[1],sys.argv[2],sys.argv[3] if len(sys.argv)>3 else None)
