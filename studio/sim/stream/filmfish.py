"""Camera survey and compact fish trajectory archive for the travelling close-up."""
from pathlib import Path
import numpy as np
import sys
sys.path.insert(0,str(Path(__file__).resolve().parent.parent/'shoal'))
from encode import unpack,encode,q,rms,dot
import struct
origin=np.array([48.,12.,0.])
def closeup(pth,view,out=None):
    first,rate,bio,data=unpack(pth)
    n=bio.shape[0]
    marks=np.loadtxt(view)
    marks=marks[(marks[:,0]>=61.229)&(marks[:,0]<=66.89)]
    visible=np.zeros(n,bool)
    occlusion=np.zeros(n,bool)
    speeds=[]
    stats=[]
    watch=[]
    for j,row in enumerate(marks):
        t=row[0]
        frame=round((t-first)*rate)
        p=data[frame,:,:3]+origin
        eye=row[1:4]
        points=p-eye
        w,u,v=row[4:13].reshape(3,3)
        z=points@w
        hy=z*row[13]
        hx=hy*2.32
        x=points@u
        y=points@v
        radius=bio[:,0]
        wide=(z>-.21)&(np.abs(x)<hx*1.27+radius+.47)&(np.abs(y)<hy*1.27+radius+.46)
        visible|=wide
        gate=(z>0)&(np.abs(x)<hx+radius*.38)&(np.abs(y)<hy+radius*.38)
        water=radius/(2*hy).clip(.01)
        orbit=row[14:17]-eye
        dist=orbit@w
        ray=orbit/dist
        across=p-eye-z[:,None]*ray
        gap=rms(across)-.52*radius-.14*z/dist
        near=(z>0)&(z<dist)&gate
        exposed=t>63.21
        if exposed:occlusion|=near&(gap<.008)
        speed=rms(data[frame+1,:,:3]-data[frame-1,:,:3])*rate*.5
        speeds+=list(speed[gate])
        thick=(water**2*.071)[gate].sum()
        if j%24==0:
            by=[np.count_nonzero((bio[:,5]==i)&gate) for i in range(6)]
            print(f'{t:6.2f} n {gate.sum():3d} area {thick:.3f} near {np.max(water[gate],initial=0):.3f}  {by} gap {np.min(gap[near],initial=99):.3f}')
        stats.append([t,np.min(rms(points)-.54*radius),np.min(gap[near],initial=9) if exposed else 9,np.max(water[gate],initial=0),thick])
    stats=np.array(stats)
    print('speed m/s',q(np.array(speeds)))
    print('camera nearest',stats[np.argmin(stats[:,1])].round(4),'highest coverage',stats[np.argmax(stats[:,-1])].round(4))
    print('eye occlusions',occlusion.sum(),'of',visible.sum())
    # Leave the eye visible without fading or popping fish in the frame.
    # Remove a whole track if it would cross that small protected angle.
    keep=visible&~occlusion
    if out:
        scratch=Path(pth).with_suffix('.selected')
        with scratch.open('wb') as f:
            f.write(struct.pack('<iifi',int(keep.sum()),len(data),first,rate))
            bio[keep].tofile(f);data[:,keep].tofile(f)
        encode(scratch,out,None,12,.49,1024)
if __name__=='__main__':closeup(*sys.argv[1:])
