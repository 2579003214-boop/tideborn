"""Compress FLIP parcels in material coordinates for realtime reconstruction.

The transform is independent of the camera. The minor axis of a weighted
covariance fits the local tangent plane. Near an isotropic patch the plane
becomes immaterial and can be omitted. In the atomized region, density is
a likelihood of keeping a small sheet rather than a radius multiplier.
"""
import argparse, struct, gzip
from pathlib import Path
import numpy as np
from scipy.spatial import cKDTree
from scipy.ndimage import gaussian_filter, map_coordinates
from read_plume import Plume, Rain
from tidefield import reconnect

PARCEL=np.dtype([('id','<u4'),('index','u1'),('density','u1'),('normal','u1'),
                 ('squash','u1'),('p','<i2',(3,)),('lift','<i2')])

def hashed(i):
    # Stable decimation, with no preference for a particular grid phase.
    x=np.array(i,dtype=np.uint32)
    x^=x>>16; x*=np.uint32(0x7feb352d)
    x^=x>>15; x*=np.uint32(0x846ca68b)
    return x^(x>>16)

def shape(p,dx):
    count=len(p)
    density=np.zeros(count,np.uint8)
    normal=np.zeros(count,np.uint8)
    squash=np.zeros(count,np.uint8)
    centers=p.copy()
    if count<6:return centers,density,normal,squash
    tree=cKDTree(p)
    for first in range(0,count,16384):
        part=slice(first,min(count,first+16384))
        q=p[part]
        d,nb=tree.query(q,k=27,distance_upper_bound=2.72*dx,workers=1)
        d=(d/dx).astype('f')
        delta=(p[np.minimum(count-1,nb)]-q[:,None,:])/dx
        # Exclude self when estimating the optical density.
        weights=np.exp(-.487*(d*d))
        num=weights.sum(1)
        rho=np.clip((num-1.)/11.72,.0,1.)
        density[part]=np.rint(31*rho**.59)
        weights/=num[:,None]
        mean=np.einsum('nk,nkj->nj',weights,delta)
        relative=delta-mean[:,None,:]
        # Conservative relaxation along the centroid of the locally fitted
        # patch. At a thin rim this removes tiny corrugations between parcels.
        centers[part]+=dx*mean*(.329*rho**.25)[:,None]
        cov=np.einsum('ni,nij,nik->njk',weights,relative,relative)
        w,rot=np.linalg.eigh(cov)
        axes=rot[:,:,0]
        axes[axes[:,1]<0]*=-1
        ratio=np.sqrt(np.maximum(.0,w[:,0])/(.007+w[:,1]))
        flat=np.clip((.802-ratio)*1.88,0,1)*np.clip((num-1.5)*.219,0,1)
        encoded=np.rint(7*flat).astype(np.uint8)
        squash[part]=encoded
        # Unoriented octahedral mapping, rotated to cover the whole square.
        u,v=(axes[:,[0,2]]/np.sum(np.abs(axes),axis=1)[:,None]).T
        a=np.rint(7.5*(1+u+v)).astype(np.uint8)
        b=np.rint(7.5*(1+u-v)).astype(np.uint8)
        normal[part]=np.where(encoded>0,a+16*b,0)
    return centers,density,normal,squash

def gather(c,stride,keep,limit,grid,rain=None,announce=True):
    if c.keep>1 and keep>1:print('decimating a sparse input')
    dx=c.h*.5*(c.keep*keep)**(1/3)
    rows=[]
    last=min(c.actual-1,np.searchsorted(c.times,limit,side='right')-1)
    if rain is not None:
        if rain.keep!=keep:raise ValueError('Air and ocean decimation differ')
        last=min(last,rain.actual-1)
    if c.actual<c.samples:last=min(last,c.actual-2)
    if last<1:raise ValueError('Cache too short')
    if last//stride>=255:raise ValueError('Use a longer stride')
    for i in range(0,last+1,stride):
        field,p=c[i]
        field=reconnect(c,field,p)
        units=1024
        if rain is not None:
            p=rain[i]
            units=rain.units
        m=(p['p'][:,1]>round(-.1143*units))&((p['speed']>1148)|(p['p'][:,1]>round(.084*units)))
        p=p[m]
        if rain is None and keep>1:p=p[hashed(p['id'])%keep==0]
        if len(p)==0:continue
        block=np.empty(len(p),dtype=PARCEL)
        block['id']=p['id']
        block['index']=i//stride
        q=p['p'].astype('f')/units
        q,rho,normal,flat=shape(q,dx)
        block['p']=np.rint(q*grid)
        block['density']=rho
        block['normal']=normal
        block['squash']=flat
        raw=field[:,:,0]
        level=gaussian_filter(np.clip(raw,-.25,2.81),.173/c.h)
        zz=(q[:,2]-c.z0)/c.h-.5
        xx=(q[:,0]-c.x0)/c.h-.5
        h=map_coordinates(level,(zz,xx),order=1,mode='nearest')
        block['lift']=np.rint((q[:,1]-np.maximum(0.,h))*512)
        rows.append(block)
        if announce and i%(stride*12)==0:
            print('scan',i,'/',last,'t=%.3f'%c.times[i],'N=',len(p),'rho',
                  np.round(np.percentile(rho,[10,50,90])).astype(int),'flat %.3f'%flat.mean(),flush=True)
    values=np.concatenate(rows)
    del rows
    idx=np.argsort(values['id'],kind='stable')
    values=values[idx]
    del idx
    return values,dx,c.start,(c.end-c.start)*stride/(c.samples-1),last//stride

def pack(values,dx,start,step,last,grid):
    # Break a track wherever the source has a sampling gap. Never spline
    # between two unrelated fragments of a marker's flight.
    cuts=(values['id'][1:]!=values['id'][:-1])|(np.diff(values['index'])!=1)
    left=np.r_[0,1+np.flatnonzero(cuts)]
    lens=np.diff(np.r_[left,len(values)])
    floor=np.maximum.reduceat(values['lift'],left)
    top=np.maximum.reduceat(values['p'][:,1],left)
    ok=(lens>=3)&(floor> -20)&(top>round(.072*grid))
    chosen=np.repeat(ok,lens)
    values=values[chosen]
    length=lens[ok]
    offsets=np.r_[0,np.cumsum(length[:-1])]
    tracks=len(offsets)
    header=np.empty((2,tracks),dtype='u1')
    header[0]=values['index'][offsets]
    header[1]=length
    positions=values['p'].copy()
    p0=positions[offsets].copy()
    motion=np.diff(positions,axis=0,prepend=positions[:1])
    motion[offsets]=0
    acceleration=np.diff(motion,axis=0,prepend=motion[:1])
    acceleration[offsets]=0
    # The first two knots have their own code so a splash can start fast.
    v0=motion[offsets+1].copy()
    acceleration[offsets+1]=0
    raw=acceleration.T.ravel()
    extra=(raw< -127)|(raw>127)
    escapes=raw[extra].copy()
    raw[extra]=-128
    d=values['density']+32*values['squash']
    n=values['normal']
    print('N tracks',tracks,'knots',len(values),'mean %.2f'%length.mean(),
          'step %.6fs'%step,'dx %.5f'%dx,'max count',np.bincount(values['index']).max(),
          'extra',len(escapes),'radii',np.percentile(d%32,[10,30,70,90]))
    print('extent',positions.min(axis=0)/grid,positions.max(axis=0)/grid,
          'max speed %.4f'%(np.linalg.norm(motion,axis=1).max()/step/grid))
    meta=struct.pack('<6I4f',0x33414753,tracks,len(values),len(escapes),last,grid,
                     start,step,dx,start+step*last)
    # All two-byte fields precede the byte planes, to keep aligned views.
    data=b''.join((meta,header.tobytes(),p0.T.tobytes(),v0.T.tobytes(),escapes.tobytes(),
                   raw.astype('i1').tobytes(),d.tobytes(),n.tobytes()))
    print('disk space',len(data),'bytes before compression')
    return data

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('source')
    parser.add_argument('destination')
    parser.add_argument('--stride',type=int,default=3)
    parser.add_argument('--keep',type=int,default=1)
    parser.add_argument('--grid',type=int,default=256)
    parser.add_argument('--limit',type=float,default=1e3)
    parser.add_argument('--rain',type=str,default=None)
    args=parser.parse_args()
    c=Plume(args.source)
    rain=Rain(args.rain) if args.rain else None
    data=pack(*gather(c,args.stride,args.keep,args.limit,args.grid,rain=rain),args.grid)
    compressed=gzip.compress(data,compresslevel=8,mtime=0)
    Path(args.destination).write_bytes(compressed)
    print('packed',len(compressed),'in',args.destination)
if __name__=='__main__':main()
