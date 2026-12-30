"""Check spacing and curvature, then store world-space material filaments."""
from pathlib import Path
import sys,struct,gzip
import numpy as np

def read(name):
    with open(name,'rb') as f:
        frames,streams,knots,r,fps,t0=struct.unpack('<5if',f.read(24))
        data=np.fromfile(f,dtype='<f4').reshape(frames,streams,knots,5)
    return data,r,fps,t0

def rms(d):return np.linalg.norm(d,axis=-1)
def q(d):return np.quantile(d,[.01,.5,.99,1.]).round(4)
def encode(src,out,stride=3,qstep=1024):
    data,r,fps,t0=read(src)
    n,m,g,_=data.shape
    print(n,m,g,r,fps,t0)
    for i in range(m):
        a=data[:,i]
        p=a[...,0:3]
        d=np.diff(p,axis=1)
        v=np.diff(p,axis=0)
        s=(d[:,:-1]*d[:,1:]).sum(-1)/(rms(d[:,:-1])*rms(d[:,1:])+1e-9)
        turn=np.arccos(s.clip(-1,1))
        print(i,'orientation',q(turn),'spacing',q(rms(d)),'speed',q(rms(v)*fps),'strength',q(a[...,3]))
    pos=data[:,:,::stride,:3]
    assert (g-1)%stride==0
    k=pos.shape[2]
    for i in range(1,stride):
        s=i/stride
        a,b,c,d=pos[:,:,:-3],pos[:,:,1:-2],pos[:,:,2:-1],pos[:,:,3:]
        p=b+(c-b)*(s*s*(3-2*s))+.5*s*(1-s)*((c-a)*(1-s)-(d-b)*s)
        error=rms(p-data[:,:,stride+i:-stride-1:stride,:3])
        print('interpolation error mm',q(error*1000))
    # For every material age and every filament the trajectory is
    # encoded in time as second differences at a submillimetre scale.
    quant=np.rint(pos*qstep).astype(np.int32)
    residual=np.concatenate((quant[:1],np.diff(quant,axis=0)[:1],np.diff(quant,axis=0,n=2)))
    assert np.max(np.abs(residual))<32767
    print('delta p',q(residual[2:]))
    w=((residual<<1)^(residual>>31)).astype('<u2')
    low=w.transpose(1,2,3,0).copy().view('u1').reshape(-1,2).T.copy()
    fl=np.stack((data[:,:,::stride,3]*33+128,data[:,:,::stride,4]*255),-1)
    info=np.rint(fl).clip(0,255).astype('u1').transpose(3,1,0,2).copy()
    header=struct.pack('<6iff',0x53555246,n,m,k,r//stride,fps,t0,1/qstep)
    payload=header+low.tobytes()+info.tobytes()
    z=gzip.compress(payload,compresslevel=9,mtime=0)
    print(len(payload),'->',len(z))
    Path(out).write_bytes(z)
if __name__=='__main__':encode(*sys.argv[1:])
