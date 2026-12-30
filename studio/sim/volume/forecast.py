"""Reduce water content to an unsigned, periodic field for real-time ray queries."""
import argparse
import struct
import gzip
import numpy as np
from pathlib import Path
from scipy.ndimage import gaussian_filter, zoom, label

ROOT=Path(__file__).parents[2]
def load(filename):
    with open(filename,'rb') as f:
        nx,ny,nz,k,t=struct.unpack('<4if', f.read(20))
        q=np.fromfile(f,dtype='<u2').reshape(ny,nz,nx)
    return q.astype(np.float32)*(.30/65535),t

def stats(field):
    path_length=field.sum(axis=0)*128/field.shape[1]
    cover=np.mean(path_length>.129)
    depth=np.mean(field>0.026,axis=(1,2))
    total=field.sum(axis=(1,2))
    y=(np.arange(len(total))+.5)/len(total)
    base=np.interp(.1,np.cumsum(total)/total.sum(),y)
    cap=np.interp(.92,np.cumsum(total)/total.sum(),y)
    group,n=label(path_length>.13)
    sizes=np.bincount(group.ravel())[1:]
    core=np.argsort(sizes)[-6:][::-1]
    sizes=100*sizes[core]/path_length.size
    print('Shape',field.shape,'cover',round(100*cover,1),'%  base / top',round(base,3),round(cap,3),
        '  largest cloud areas',np.round(sizes,1))
    print('Density by altitude',''.join(' ▂▃▄▅▆▇█'[min(7,int(np.round(19*v)))] for v in depth))

def store(path,out,width=0,scale=.22,gamma=.797):
    field,t=load(path)
    stats(field)
    d,h,w=field.shape
    if not width:width=w
    assert 0<width<=256
    s=width/w
    field=gaussian_filter(field,sigma=.393/s,mode=('reflect','wrap','wrap'))
    if s!=1.:
        field=zoom(field,s,order=1,mode='grid-wrap',grid_mode=True)
    a=np.clip((field-.00072)/scale,0.,1.)
    output=np.rint(255*np.power(a,gamma)).astype(np.uint8)
    nz,ny,nx=output.shape
    assert nx==ny and nz<=256
    header=struct.pack('<4I4f', 0x444c4354,nx,ny,nz,t,scale,gamma,.00072)
    raw=header+output.tobytes()
    encoded=gzip.compress(raw,compresslevel=9,mtime=0)
    assert gzip.decompress(encoded)==raw
    out.write_bytes(encoded)
    q=scale*np.power(output.astype('f')/255,1/gamma)
    print(out.name,'time',t,'bytes',len(encoded),'of',len(raw),'max error',np.max(abs(q-field)),
          'mass ratio',q.sum()/field.sum())

if __name__=='__main__':
    args=argparse.ArgumentParser()
    args.add_argument('path',type=Path)
    args.add_argument('--width',type=int,default=0)
    args.add_argument('--out',type=Path,default=ROOT/'src/assets/waterContent.bin')
    args.add_argument('--inspect',action='store_true')
    a=args.parse_args()
    if a.inspect:
        stats(load(a.path)[0])
    else:
        store(a.path,a.out,a.width)
