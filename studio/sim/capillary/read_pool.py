"""Read an axisymmetric pool geometry cache and inspect its free-surface sections."""
from pathlib import Path
import struct, sys
import numpy as np

class Pool:
    def __init__(self,path):
        path=Path(path).with_suffix('.pool')
        self.path=path
        with open(path,'rb') as f:
            magic,self.nr,self.ny,self.count,self.h,self.bottom,self.duration,self.radius,self.height=struct.unpack('<4i5d',f.read(56))
        if magic!=0x45564944:raise ValueError('Unknown geometry')
        self.times=np.linspace(0,self.duration,self.count)
        self.r=(np.arange(self.nr)+.5)*self.h
        self.y=self.bottom+(np.arange(self.ny)+.5)*self.h
        have=(path.stat().st_size-56)//(self.nr*self.ny*4)
        self.available=have
        self.sdf=np.memmap(path,offset=56,mode='r',dtype='<f4',shape=(have,self.ny,self.nr))

    def frame(self,t):
        i=np.searchsorted(self.times,min(max(t,0),self.times[self.available-1]),side='left')
        return self.sdf[min(self.available-1,i)]

    def inspect(self,t,scale=8,radius=5.,low=-3,high=4.5):
        from scipy.ndimage import map_coordinates
        r=np.arange(-radius,radius+.001,1/scale)
        y=np.arange(high,low,-2/scale)
        rr,yy=np.meshgrid(np.abs(r),y)
        sdf=map_coordinates(self.frame(t),[(yy-self.bottom)/self.h-.5,rr/self.h-.5],order=1,mode='nearest')
        print(self.path.stem,'t=',t)
        for row in sdf:
            print(''.join('#' if x<-.12 else 'o' if x<.0 else '.' if x<.074 else ' ' for x in row))

if __name__=='__main__':
    file=sys.argv[1]
    p=Pool(file)
    if len(sys.argv)>2:
        for t in sys.argv[2:]:p.inspect(float(t),6,4.1,-3.,3.)
    else:
        print(p.path,p.available,p.count)
        rows=np.genfromtxt(Path(file).with_suffix('.csv'),delimiter=',',names=True)
        for row in rows[::max(1,len(rows)//16)]:
            print('t=%5.2f  crest=%6.3f at %5.2f  axis=%6.3f  low=%6.3f  dV=%7.3f  elapsed=%6.1f'%(row['time'],row['crest'],row['rimRadius'],row['axisHeight'],row['low'],row['volume'],row['elapsed']))
