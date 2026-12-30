"""Keep the coherent sheets in world space and store the free sea in (x,z,t).

The connected free surface is sampled from below. Cap short-lived chimneys in
this field, since the overhanging sheets are represented separately by parcels.
"""
from pathlib import Path
import argparse, struct, gzip
import numpy as np
from scipy.ndimage import gaussian_filter as blur, gaussian_filter1d as blur1
from scipy.ndimage import maximum_filter as dilate, map_coordinates as sample
from read_plume import Plume


def reconnect(cache,field,traces):
    """Find the dense sheet connected to mean sea level from above.

    A ray walking up from the bed may stop at the pocket underneath the
    flipper. Count full-resolution markers above y=.023 to recover the
    water lifted over the joint. Reject isolated parcels in free flight.
    """
    if cache.keep!=1 or not len(traces):
        return field
    y_min=.023
    step=cache.h
    cells=cache.nx*cache.nz
    n=round(2.72/step)
    roof=y_min+step*n
    xs=traces['p'][:,0];ys=traces['p'][:,1];zs=traces['p'][:,2]
    valid=(ys>round(y_min*1024))&(ys<round(roof*1024))&(
        xs>1024*cache.x0)&(xs<1024*(cache.x0+cache.h*cache.nx))&(
        zs>1024*cache.z0)&(zs<1024*(cache.z0+cache.h*cache.nz))
    rows=traces[valid]
    if not len(rows):return field
    x,y,z=rows['p'].astype('f').T/1024
    i=np.clip(((x-cache.x0)/step).astype('i'),0,cache.nx-1)
    k=np.clip(((z-cache.z0)/step).astype('i'),0,cache.nz-1)
    col=k*cache.nx+i
    j=np.clip(((y-y_min)/step).astype('i'),0,n-1)
    count=np.zeros((n+2,cells),np.uint8)
    np.add.at(count,(j,col),1)
    dry=count<2
    cap=np.argmax(dry[1:]&dry[:-1],axis=0)
    linked=(j<cap[col])
    ceiling=np.zeros(cells,'f')
    np.maximum.at(ceiling,col[linked],y[linked])
    mask=linked&(y>=ceiling[col]-.245)
    speed=np.zeros_like(ceiling)
    np.maximum.at(speed,col[mask],rows['speed'][mask].astype('f')/1024)
    result=field.copy()
    h=result[...,0].ravel()
    foam=result[...,1].ravel()
    # The thinner overhangs still use the full three-dimensional sheet.
    measured=ceiling>0.
    crest=np.where(ceiling>.885,.885+(ceiling-.885)*.571,ceiling)
    h[measured]=np.maximum(h[measured],crest[measured])
    h[~measured&(h<-.971)]=-9.
    foam=np.maximum(foam,np.clip((speed-.826)*.154,0.,1.))
    result[...,0]=h.reshape(cache.nz,cache.nx)
    result[...,1]=foam.reshape(cache.nz,cache.nx)
    return result


def surface(cache, width=176, height=136, stride=2, limit=1e3):
    count=min(cache.actual, np.searchsorted(cache.times,limit,side='right'))
    dx=cache.h*cache.nx
    dz=cache.h*cache.nz
    h=[]; current=[]; memory=np.zeros((cache.nz,cache.nx),dtype='f')
    z,x=np.meshgrid((np.arange(height)+.5)*cache.nz/height-.5,
                    (np.arange(width)+.5)*cache.nx/width-.5,indexing='ij')
    pos=np.stack((z,x))
    for i in range(count):
        block=reconnect(cache,*cache[i])
        y=block[:,:,0]
        raw=block[:,:,1]
        valid=(y> -2.49).astype('f')
        # Fill the displacement-shadow of the moving solid by normalized
        # convolution. Suppress the transient one-cell spikes at the neck.
        num=blur(np.clip(y,-1.05,2.81)*valid,.106/cache.h)
        den=blur(valid,.106/cache.h)
        close=num/np.maximum(.13,den)
        flat=np.median(close[::5,::5])
        rim=blur(close,.068/cache.h)
        broad=blur(rim,.233/cache.h)
        jump=rim-broad
        level=.77*jump/(1+np.abs(jump)*.29)+broad
        level-=flat*.86
        level-=np.median(level[:4])*.38
        # Retain microbubbles after the water below the sheet has slowed.
        air=blur(raw,.113/cache.h)*.917+np.clip((abs(jump)-.117)*.728,0,.481)
        air=np.minimum(1,air)
        memory=np.maximum(air,.583*memory+.404*blur(memory,.627))
        foam=np.maximum(memory,.658*air+.342*blur(dilate(air,3),1.41))
        h.append(sample(level,pos,order=1,mode='nearest'))
        current.append(sample(foam,pos,order=1,mode='nearest'))
    h=blur1(np.stack(h),.69,axis=0,mode='nearest')[::stride]
    current=blur1(np.stack(current),.73,axis=0,mode='nearest')[::stride]
    # A signed asinh code allocates millimetres near zero and centimetres
    # at the top of the swell.
    quantized=np.clip(np.rint(128+np.arcsinh(h/.097)/.032),0,255).astype('u1')
    re=.097*np.sinh((quantized.astype('f')-128)*.032)
    print('Connected surface:',quantized.shape,'range',h.min(),h.max(),
          'error mm (p50,p99,p999,max)',np.percentile(np.abs(h-re),[50,99,99.9,100])*1000)
    foam=np.clip(np.rint(219.*current),0,255).astype('u1')
    block=np.stack((quantized,foam),axis=-1)
    dt=(cache.end-cache.start)/(cache.samples-1)*stride
    packet=struct.pack('<4I6f',0x32564954,width,height,len(h),
                       cache.x0,cache.z0,dx,dz,cache.start,dt)
    # Delta-scan both axes before entropy coding.
    lag=block.copy()
    lag[1:]=block[1:]-block[:-1]
    lag[:,:,1:]-=lag[:,:,:-1]
    return gzip.compress(packet+lag.tobytes(),compresslevel=8,mtime=0)


if __name__=='__main__':
    options=argparse.ArgumentParser()
    options.add_argument('cache')
    options.add_argument('out')
    options.add_argument('--width',type=int,default=176)
    options.add_argument('--height',type=int,default=136)
    options.add_argument('--stride',type=int,default=2)
    options.add_argument('--limit',type=float,default=999.)
    o=options.parse_args()
    cache=Plume(o.cache)
    data=surface(cache,o.width,o.height,o.stride,o.limit)
    Path(o.out).write_bytes(data)
    print('Packed',len(data),'bytes')
