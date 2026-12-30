"""Rebuild a free surface from the markers shed by the last primary.
Only narrow-band runs which differ from the mean sea level are retained.
No camera, projection or image sampling enters this archive.
"""
from pathlib import Path
import gzip,struct,argparse
from read_plume import Plume,np
from scipy.ndimage import gaussian_filter as blur, distance_transform_edt as edt, map_coordinates, maximum_filter, median_filter
from time import perf_counter
from io import BytesIO

def sat(a):return np.clip(a,0.,1.)
def ease(a):
    t=sat(a)
    return t*t*(3.-2.*t)

def runs(data,plane):
    # Absolute span addresses. No dependency on the preceding time sample.
    q=(plane!=data).reshape(-1,data.shape[-1])
    pad=np.pad(q,((0,0),(1,1)))
    j,x=np.where(pad[:,1:]!=pad[:,:-1])
    line=j[::2]
    start,end=x[::2],x[1::2]
    spans=BytesIO()
    flat=data.reshape(-1)
    # A few equal voxels in the middle of a run are cheaper than a new tag.
    off=line*data.shape[-1]+start;last=off+end-start
    if len(off):
        skip=np.nonzero(off[1:]-last[:-1]>5)[0]
        a=np.r_[off[0],off[skip+1]]
        b=np.r_[last[skip],last[-1]]
        for i,k in zip(a,b):
            for l in range(int(i),int(k),32000):
                r=min(int(k),l+32000)
                spans.write(struct.pack('<IH',l,r-l));spans.write(flat[l:r])
    return spans.getvalue()
def sputter(p,origin,h,shape,weight):
    """Cloud-in-cell density, at the volume cell centres."""
    x,y,z=((p-origin)/h-.5).T
    i=np.floor(x).astype('i')
    j=np.floor(y).astype('i')
    k=np.floor(z).astype('i')
    a,b,c=x-i,y-j,z-k
    n,m,l=shape[::-1]
    mask=(i>=0)&(i+1<n)&(j>=0)&(j+1<m)&(k>=0)&(k+1<l)
    a,b,c=a[mask],b[mask],c[mask]
    key=(i[mask]+n*(j[mask]+m*k[mask]))
    array=np.zeros(n*m*l,'f')
    for dx,wx in enumerate([1-a,a]):
        for dy,wy in enumerate([1-b,b]):
            for dz,wz in enumerate([1-c,c]):
                np.add.at(array,key+dx+n*(dy+m*dz),weight*wx*wy*wz)
    return array.reshape(shape)

def supply(opts):
    pl=Plume(opts.source)
    h=opts.spacing
    first=perf_counter()
    if pl.actual!=pl.samples:raise RuntimeError('Incomplete quill cache')
    # Tangent frame units. The air volume extends well beyond the wet part.
    long=pl.longitudinal>1
    extent=57.05 if long else 42.
    nx=int(np.ceil(extent/h/8))*8
    nz=int(np.ceil(5.604/h/8))*8
    ny=int(np.ceil(5.149/h/8))*8
    origin=h*np.array([-np.ceil(7.088/h),-np.ceil(.71/h),-.5*nz],'f')
    dims=(nz,ny,nx)
    x=origin[0]+h*(np.arange(nx)+.5)
    z=origin[2]+h*(np.arange(nz)+.5)
    y=(origin[1]/h+(np.arange(ny,dtype='f')+.5)).reshape(1,ny,1)
    Z,X=np.meshgrid((z-pl.z[0])/pl.h,(x-pl.x[0])/pl.h,indexing='ij')
    foot=[Z,X]
    reference=pl[0][0][...,0].copy()
    ref=blur(reference,.79)
    def code(d):return np.uint8(np.clip(np.rint(128.+20.*d),0,255))
    plane=code(y)
    margin=1.-ease((np.abs(z)-2.28)/.495)
    # Taper before either the wall or the legacy signed-short ceiling.
    endx=49.13 if long else 31.845
    border=margin[:,None]*ease((x+6.9)/1.48)*ease((endx-x)/2.44)
    packs=[]
    print('grid',dims,'lower',origin,'spacing',h)
    stride=opts.stride
    count=(pl.samples-1)//stride+1
    for k in range(0,pl.actual,stride):
        surface,particles=pl[k]
        q=particles['p'].astype('f')/1024.
        # Flatten quiescent stratification noise without erasing a negative
        # trough at the moving contact or a positive receding meniscus.
        noise=blur(surface[...,0],.79)-ref
        active=maximum_filter(surface[...,1],size=5)
        height=map_coordinates(noise*ease((active-.01)/.194),foot,order=1,mode='constant')
        height=blur(height,(.8,.593))
        floor=border*np.clip(height/h,-3.285,1.029)
        field=y-floor[:,None,:]
        field=y+np.clip(field-y,-4.,3.)*(1.-ease((abs(field)-1.)/4.34))
        data=code(field)
        q=q[(q[:,1]>-.077)&(q[:,0]>-6.716)&(q[:,0]<endx)&(abs(q[:,2])<2.611)]
        if len(q)>0 and q[:,1].max()>.039:
            lo=np.maximum(0,np.floor((q.min(axis=0)-origin)/h).astype('i')-8)
            hi=np.minimum(dims[::-1],np.ceil((q.max(axis=0)-origin)/h).astype('i')+9)
            a,b,c=(slice(l,r) for l,r in zip(lo[::-1],hi[::-1]))
            local=data[a,b,c].shape
            weight=(pl.h/(h*2.))**3
            rho=sputter(q,origin+h*lo,h,local,weight)
            density=blur(rho,(.663,.648,.731),mode='constant',truncate=3.)
            occupied=density>opts.iso
            if np.any(occupied):
                # Redistance outside of the subvoxel interface. A signed
                # density derivative supplies the fractional crossing.
                d=np.where(occupied,.5-edt(occupied),edt(~occupied)-.5).astype('f')
                mag=np.maximum(.113,np.sqrt(sum(v*v for v in np.gradient(density))))
                correction=np.clip((opts.iso-density)/mag,-1.457,1.457)
                detail=1.-ease((np.abs(d)-.46)/1.145)
                d=d+(correction-d)*detail
                d=blur(d,.586,mode='nearest')
                floor0=field[a,b,c]
                # Smooth union of the mean liquid column and isolated sheets.
                k0=.747
                d=np.minimum(d,floor0)-np.maximum(0.,k0-np.abs(d-floor0))**2/(4.*k0)
                d=floor0+np.minimum(0.,d-floor0)*border[a,c][:,None,:]
                data[a,b,c]=code(d)
        packed=runs(data,plane)
        packs.append(packed)
        if k%(stride*20)==0 or len(packs)==count:
            print('%d / %d, %.2f s, %d tracers, %d B, max wet %.1f mm'%(
                len(packs),count,perf_counter()-first,len(particles),len(packed),
                (np.where(data<128)[1].max()+.5+origin[1]/h)*h*20),flush=True)
    start=pl.start;dt=(pl.times[1]-start)*stride
    head=struct.pack('<5I6f',0x33524143,nx,ny,nz,len(packs),*origin,h,start,dt)
    index=np.cumsum([0]+[len(q) for q in packs],dtype='<u4')
    payload=head+index.tobytes()+b''.join(packs)
    data=gzip.compress(payload,compresslevel=7,mtime=0)
    Path(opts.out).write_bytes(data)
    print('raw',len(payload),'packed',len(data),'elapsed',perf_counter()-first,flush=True)

if __name__=='__main__':
    ap=argparse.ArgumentParser()
    ap.add_argument('source')
    ap.add_argument('--spacing',type=float,default=.124)
    ap.add_argument('--iso',type=float,default=.182)
    ap.add_argument('--stride',type=int,default=1)
    ap.add_argument('--out',required=True)
    supply(ap.parse_args())
