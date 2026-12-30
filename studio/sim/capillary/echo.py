"""Continue the resolved pool with the Hankel modes of an unbounded sea.
Heights and slopes are expressed in the radius of the small, last drop.
"""
from pathlib import Path
from read_pool import Pool
from scipy.special import j0,j1,roots_legendre
from scipy.integrate import trapezoid
import numpy as np
import sys,gzip,struct,argparse

def height(pool,frame):
    phi=pool.sdf[frame]
    i=(phi<0.).sum(axis=0)-1
    j=np.arange(len(i))
    a=phi[i,j];b=phi[i+1,j]
    if np.max(a)>.0 or np.min(b)<.0:raise ValueError('Multivalued surface too early for continuation')
    return pool.y[i]+pool.h*a/(a-b)

def derivative(pool,frame):
    dt=pool.times[1]
    times=np.arange(-4,5)
    # Symmetric nine-sample local cubic. Reject grid-scale reinitialization noise.
    samples=np.stack([height(pool,frame+d) for d in times])
    fit=np.polynomial.polynomial.polyfit(times*dt,samples,3)
    return fit[0],fit[1]

class Waves:
    def __init__(self,pool,index):
        self.origin=pool.times[index]
        H,B=derivative(pool,index)
        r=pool.r
        cutoff=np.clip((r-7.93)/2.41,0.,1.)
        weight=1.-cutoff*cutoff*(3.-2.*cutoff)
        # Return the small amount of liquid removed by the outer window
        # to the shoulder, and enforce zero net flux at the handover.
        seal=np.sin(np.pi*cutoff)**4
        seal/=np.dot(seal,2*np.pi*r*pool.h)
        H=weight*H;B=weight*B
        H+=seal*(4.*np.pi/3.-np.dot(H,2*np.pi*r*pool.h))
        B-=seal*np.dot(B,2*np.pi*r*pool.h)
        nodes,weights=roots_legendre(625)
        k=(nodes+1.)*7.283
        dk=weights*7.283
        # H(k) = integral of r H(r) J_0(k r) dr
        basis=j0(k[:,None]*r)*(pool.h*r)[None,:]
        self.k=k
        self.a=(basis@H)*dk*k
        self.b=(basis@B)*dk*k
        self.volume=sum(2*np.pi*H*pool.h*r)
    def at(self,r,t,viscosity=.008,capillary=.286):
        dt=np.asarray(t).reshape(-1,1)-self.origin
        k=self.k
        decay=2*viscosity*k*k
        omega=np.sqrt(np.maximum(.00001,(k+capillary*k**3)*np.tanh(5.*k)-decay**2))
        u=np.exp(-dt*decay)*(self.a*np.cos(omega*dt)+(self.b+decay*self.a)*np.sin(omega*dt)/omega)
        x=k[:,None]*r
        return u@j0(x),-(u*k)@j1(x)
    def match(self,pool,params):
        q=np.flatnonzero(pool.times>=self.origin)[::5]
        v=pool.r<=7.797
        ref=np.stack([height(pool,j)[v] for j in q])
        normal=np.sqrt(np.mean(ref**2))
        result=[]
        for visc,sigma in params:
            h,_=self.at(pool.r[v],pool.times[q],visc,sigma)
            score=np.sqrt(np.mean((h-ref)**2))/normal
            result.append((score,visc,sigma))
        return sorted(result)
def encode(a):
    pool=Pool(a.source)
    index=int(round(a.start/pool.times[1]))
    waves=Waves(pool,index)
    if a.compare:
        params=[(v,s) for s in (.255,.286,.31,.337) for v in (.002,.006,.009,.014,.022)]
        print('relative RMS, viscosity, tension',waves.match(pool,params)[:4])
    extent=47.3
    r=np.linspace(0.,extent,856)
    t=np.linspace(waves.origin,43.,276)
    h,s=waves.at(r,t,a.viscosity,a.tension)
    for j in (0,7,14,40,85,150,210,275):
        i=np.argmax(np.abs(h[j]))
        print('t %.2f   height %.4f at %.2f   slope %.4f   integral %.3f'%(t[j],h[j,i],r[i],
          np.max(abs(s[j])),trapezoid(2*np.pi*r*h[j],r)))
    raw=np.stack([h,s],axis=-1)
    scale=np.max(abs(raw),axis=(0,1))*1.013
    trace=np.rint(32768.+raw*32766/scale).astype('<u2')
    # The third radial finite difference is small except near the origin.
    for i in range(3):
        trace=np.diff(trace,axis=1,prepend=np.zeros_like(trace[:,:1]))
    header=struct.pack('<3I5f',0x344f4845,len(r),len(t),extent,waves.origin,t[-1],*scale)
    data=gzip.compress(header+trace.tobytes(),compresslevel=8,mtime=0)
    print('size',len(data),'range',scale,'initial volume',waves.volume)
    Path(a.out).write_bytes(data)
if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('source')
    p.add_argument('--start',type=float,default=5.59)
    p.add_argument('--compare',action='store_true')
    p.add_argument('--viscosity',type=float,default=.009)
    p.add_argument('--tension',type=float,default=.286)
    p.add_argument('--out',default='src/assets/echo.bin')
    encode(p.parse_args())
