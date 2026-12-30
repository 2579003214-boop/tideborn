"""Compact a physical impact into meridians and a volume for refraction.
Each profile is an ordered zero contour. Only radial and vertical positions
are stored. All revolution, deformation and shading happen at playback.
"""
from pathlib import Path
import argparse, gzip, struct, sys
import numpy as np
from scipy.ndimage import gaussian_filter1d, map_coordinates
from scipy.interpolate import CubicSpline
from read_pool import Pool

def curve(phi,pool,outer):
    # Follow the zero set from the top of the axis. Edge identity uses
    # integer addresses in a dual grid. A stencil with four crossings is
    # resolved using the asymptote of its own bilinear interpolant.
    W=pool.nr
    corners=[phi[:-1,:-1],phi[:-1,1:],phi[1:,1:],phi[1:,:-1]]
    bits=sum((c<0)*(1<<i) for i,c in enumerate(corners))
    ys,xs=np.where((bits>0)&(bits<15))
    coords={}
    next_cell={}
    start=None
    edge_ids=(0,3,2*W,1)
    for y,x in zip(ys,xs):
        code=bits[y,x]
        ids=[]
        c=[a[y,x] for a in corners]
        for edge in range(4):
            m=(edge+1)%4
            if ((code>>m)^(code>>edge))&1:
                k=2*(int(y)*W+int(x))+edge_ids[edge]
                ids.append(k)
                if k not in coords:
                    t=float(c[edge]/(c[edge]-c[m]))
                    r=x+[t,1,1-t,0][edge]
                    h=y+[0,t,1,1-t][edge]
                    coords[k]=((r+.5)*pool.h,pool.bottom+(h+.5)*pool.h)
                if x==0 and edge==3:start=k
        if len(ids)==4 and c[0]*c[2] < c[1]*c[3]:ids=ids[3:]+ids[:3]
        for a,b in zip(ids[::2],ids[1::2]):
            next_cell.setdefault(a,[]).append(b)
            next_cell.setdefault(b,[]).append(a)
    previous,k=None,start
    profile=[(0.,coords[start][1])]
    while True:
        profile.append(coords[k])
        if profile[-1][0]>outer:break
        links=[a for a in next_cell[k] if a!=previous]
        if len(links)!=1:raise RuntimeError(('open/closed contour',coords[k],len(profile),len(coords)))
        previous,k=k,links[0]
        if k==start:raise RuntimeError('unmerged drop')
    return np.asarray(profile)

def resample(c,outer,samples):
    # The tank has zero normal flux at its far wall. Continue its height
    # briefly, then return it to the ocean datum with a horizontal tangent.
    ext=np.linspace(c[-1,0],outer,64)[1:]
    c=np.vstack([c,np.column_stack((ext,np.full_like(ext,c[-1,1])))])
    arclength=np.r_[0.,np.cumsum(np.linalg.norm(np.diff(c,axis=0),axis=1))]
    ds=.005
    s=np.arange(0,arclength[-1]+.5*ds,ds)
    v=np.stack([np.interp(s,arclength,a) for a in c.T],axis=1)
    # Mirror at the axis and extend at the outer edge to preserve slopes.
    left=v[70:0:-1]*[-1.,1.]
    right=v[-1]+np.arange(1,70)[:,None]*[ds,0]
    w=np.vstack((left,v,right))
    def smooth(sigma,order=0):
        return gaussian_filter1d(w,sigma/ds,order=order,axis=0)[len(left):len(left)+len(v)]/ds**order
    curv=np.linalg.norm(smooth(.021,2),axis=1)
    # Pinned chord at the crest. Retain its actual thickness and radius,
    # attenuate variations below the pressure solver's cell spacing.
    attenuation=1./(1.+(curv/5.27)**2)
    v=smooth(.012)+(smooth(.033)-smooth(.012))*attenuation[:,None]
    v[0,0]=0
    v[-1,0]=outer
    r=np.clip((outer-v[:,0])/1.432,0,1)
    v[:,1]*=r*r*(3-2*r)
    # Denser knots at the rolled lip. Limit density away from the calm edge.
    weight=(1.+.64*np.minimum(4.,np.sqrt(curv)))*(.43+.57*r)
    weight=gaussian_filter1d(weight,.169/ds)
    mass=np.cumsum(weight)
    return np.array([np.interp(np.linspace(mass[0],mass[-1],samples),mass,a) for a in v.T]).T

def volume(x,y):
    return np.pi*np.sum(np.diff(x*x)*.5*(y[1:]+y[:-1]))

def surf(x,outer):
    q=np.clip((x-5.91)/(outer-5.91),0.,1.)
    return (4*q*(1-q))**2

def guide(profile):
    a=np.flatnonzero((profile[:,0]>1.03)&(profile[:,0]<5.4))
    k=a[np.argmax(profile[a,1])]
    return profile[k]
def pack(options):
    pool=Pool(options.file)
    if pool.count!=pool.available:raise ValueError('Unfinished file')
    n=options.knots+1
    R=9.725
    B=-3.13;T=5.48
    nx=options.width
    ny=round(nx*(T-B)/R)
    r=np.linspace(0,R,nx);y=np.linspace(B,T,ny)
    a,b=np.meshgrid(r/pool.h-.5,(y-pool.bottom)/pool.h-.5)
    coords=np.array([b,a],np.float32)
    # Avoid the disconnected incoming bead. Time 0 of the geometry is contact.
    index=next(i for i,phi in enumerate(pool.sdf) if max(np.diff((phi[:,0]<0).astype(int)))<=0)
    count=pool.available-index
    out=np.empty((count,n,2),dtype=float)
    sdf=np.empty((count,ny,nx),dtype=np.uint8)
    far=.49
    sections=[]
    for j,phi in enumerate(pool.sdf[index:]):
        c=curve(phi,pool,8.744)
        out[j]=resample(c,R,n)
        # Spread the small residual from blending into the exterior sea
        # across the far shoulder and preserve the displaced volume.
        x,z=out[j].T
        correction=(4*np.pi/3-volume(x,z))/volume(x,surf(x,R))
        z+=surf(x,R)*correction
        assert abs(volume(x,z)-4*np.pi/3)<1.e-6
        # Signed distance. Linear near the interface for stable root finding.
        d=map_coordinates(phi,coords,order=1,mode='nearest')
        ext=np.clip((R-r)/1.432,0,1)
        ext=ext*ext*(3-2*ext)
        d=d*ext[None,:]+y[:,None]*(1-ext[None,:])-surf(r,R)[None,:]*correction
        sdf[j]=np.clip(np.rint(128.+127*d/far),1,255).astype(np.uint8)
        dl=np.linalg.norm(np.diff(out[j],axis=0),axis=1)
        rim=guide(out[j])
        sections.append([pool.times[j+index],len(c),dl.sum(),dl.max(),rim[0],rim[1],out[j,0,1]])
        if j%32==0:print('section %3d  t%5.2f  arc=%.3f  rim=%5.3f,%5.3f'%(j,pool.times[j+index],dl.sum(),*rim),flush=True)
    # Continuous trajectories between time slices.
    step=pool.times[1]
    head=struct.pack('<4I6f',n,count,nx,ny,R,B,T,step,far,pool.times[index])
    normalized=(out-[0,B])/[R,T-B]
    if np.min(normalized)<-.00002 or np.max(normalized)>1.00002:
        raise ValueError('Surface exceeds quantization volume')
    pos=np.rint(normalized.clip(0,1)*65535.).astype('<u2')
    stepdiff=np.diff(pos,axis=1,prepend=np.zeros_like(pos[:,:1]))
    delta=np.diff(stepdiff,axis=0,prepend=np.zeros_like(stepdiff[:1]))
    compressed=gzip.compress(head+delta.tobytes()+sdf.tobytes(),compresslevel=8,mtime=0)
    Path(options.out).write_bytes(compressed)
    np.savetxt(pool.path.with_suffix('.guide.csv'),sections,delimiter=',',header='t,raw,length,maxStep,r,h,axis',fmt='%.6g')
    print('knots',n,'frames',count,'field',nx,ny,'max arc',np.amax(np.array(sections)[:,2]),'packed',len(compressed))

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('file')
    parser.add_argument('--knots',type=int,default=768)
    parser.add_argument('--width',type=int,default=260)
    parser.add_argument('--out',default='src/assets/rim.bin')
    pack(parser.parse_args())
