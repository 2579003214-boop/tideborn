"""Measure water height, spray lifetimes and spatial spread from the physical cache."""
from pathlib import Path
from dataclasses import dataclass
import sys,struct
import numpy as np
TRACER=np.dtype([('id','<u4'),('p','<i2',(3,)),('speed','<u2')])

class Rain:
    """The detached replay shares the source sample times and material IDs."""
    def __init__(self,path):
        self.file=Path(path).open('rb')
        magic,self.actual,self.keep,self.units=struct.unpack('<4i',self.file.read(16))
        if magic!=0x33524941 or not 1<=self.actual<4096 or self.units<1:
            raise ValueError('Invalid air cache')
        self.offsets=[]
        for i in range(self.actual):
            n=struct.unpack('<I',self.file.read(4))[0]
            if n>10_000_000:raise ValueError('Invalid marker count')
            self.offsets.append((self.file.tell(),n))
            self.file.seek(n*12,1)
    def __getitem__(self,i):
        pos,n=self.offsets[i]
        self.file.seek(pos)
        p=np.fromfile(self.file,dtype=TRACER,count=n)
        if len(p)!=n:raise ValueError('Incomplete air sample')
        return p

class Plume:
    def __init__(self,path):
        self.path=Path(path).with_suffix('.plume')
        self.file=self.path.open('rb')
        header=self.file.read(52)
        m,self.nx,self.ny,self.nz,self.samples,*bounds=struct.unpack('<5i8f',header)
        if m not in (0x46414553,0x47414553): raise ValueError('Not a valid plume')
        self.longitudinal=4 if m==0x47414553 else 1
        self.x0,self.y0,self.z0,self.h,self.start,self.end,self.fps,self.keep=bounds
        self.x=self.x0+(np.arange(self.nx)+.5)*self.h
        self.z=self.z0+(np.arange(self.nz)+.5)*self.h
        self.times=np.linspace(self.start,self.end,self.samples)
        self.offsets=[]
        for i in range(self.samples):
            offset=self.file.tell()
            b=self.file.read(4)
            if len(b)<4:break
            n=struct.unpack('<I',b)[0]
            if n>10000000:raise ValueError('Unsafe sample size')
            self.offsets.append((offset+4,n))
            self.file.seek(self.nx*self.nz*8+n*12,1)
        self.actual=len(self.offsets)

    def __getitem__(self,index):
        offset,count=self.offsets[index]
        self.file.seek(offset)
        surface=np.fromfile(self.file,dtype='<f4',count=self.nx*self.nz*2).reshape(self.nz,self.nx,2)
        points=np.fromfile(self.file,dtype=TRACER,count=count)
        if self.longitudinal!=1:
            points=points.astype([('id','<u4'),('p','<i4',(3,)),('speed','<u2')])
            points['p'][:,0]*=self.longitudinal
        return surface,points

    def inspect(self,t):
        i=np.argmin(abs(self.times-t))
        s,p=self[i]
        x,y,z=p['p'].astype(float).T/1024
        hist,_,_=np.histogram2d(y,x,bins=[np.linspace(-.4,14,26),np.linspace(-10,16,80)])
        print('t',round(self.times[i],3),'  count',len(p))
        for row in hist[::-1]:
            print(''.join(' .,:+oc0@#'[min(9,int(1+np.log2(val)*1.3)) if val else 0] for val in row))

    def describe(self):
        print('n   t     count    y90    y99   ymax     x05    x95   z95   h01   h99   foam   h0')
        for i in range(0,self.actual,max(1,self.actual//18)):
            s,p=self[i]
            x,y,z=p['p'].astype(float).T/1024
            if not len(p):continue
            h=s[...,0]
            print('%3d %5.2f %6d  '%(i,self.times[i],len(p))+' '.join('%5.2f'%f for f in (
              np.percentile(y,90),np.percentile(y,99),y.max(),np.percentile(x,5),np.percentile(x,95),
              np.percentile(abs(z),95),np.percentile(h,1),np.percentile(h,99),np.mean(s[...,1]),np.median(h))))

if __name__=='__main__':
    p=Plume(sys.argv[1])
    if len(sys.argv)>2:
        for t in sys.argv[2:]:p.inspect(float(t))
    else:p.describe()
