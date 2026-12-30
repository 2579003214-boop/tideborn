"""Choose a camera location by minimizing condensate on story sightlines.
The objective checks a few angular clearances, never any pixel colours.
"""
import numpy as np
import argparse
from scipy.ndimage import map_coordinates
from pathlib import Path
from forecast import ROOT,load
from dataclasses import dataclass

@dataclass
class Cloud:
    base: float = -.041
    thickness: float=.234
    curvature: float=.015
    scale: float=6700.
    threshold: float=.156
    yaw: float=.175
    elevation: float=.233
    radius: float=.094
    density: float=.847
    t: float=5.7

    def ray(self,field,ox,oz,theta,altitude):
        h=np.linspace(.264,.878,36)
        y=self.base+h*self.thickness
        a=self.curvature*np.cos(altitude)**2
        r=2*y/(np.sin(altitude)+np.sqrt(np.sin(altitude)**2+4*a*y))
        x=ox[:,None]+np.cos(altitude)*np.sin(theta)*r+.047*(h-.5)-.00213*self.t*(.57+.79*h)
        z=oz[:,None]-np.cos(altitude)*np.cos(theta)*r-.036*(h-.5)+.000783*self.t*(.57+.79*h)
        pos=np.stack((np.broadcast_to(h,x.shape),z,x))
        d=map_coordinates(field,pos*np.array(field.shape)[:,None,None]-.5,order=1,mode='grid-wrap')
        return 1.-np.exp(-(np.maximum(0.,d-self.threshold)*np.gradient(r)).sum(axis=1)*164*self.density)

    def positions(self,file):
        field,t=load(file)
        field=np.clip((field-.00072)/.22,0.,1.)**.797
        rng=np.random.default_rng(924981)
        x,z=rng.random((2,4096))
        samples=[]
        def evaluate(dx,dy):
            return self.ray(field,x,z,self.yaw+dx,self.elevation+dy)
        r=self.radius
        moon=[evaluate(0,0)]
        for a in np.linspace(0,2*np.pi,16,endpoint=False):
            moon.append(evaluate(np.cos(a)*r,np.sin(a)*r))
        moon.extend([evaluate(.009,-r-.031),evaluate(.01,-r-.071),evaluate(.014,-r-.107)])
        clear=np.mean(moon,axis=0)+np.max(moon,axis=0)*.29
        def side(sign):
            pairs=[(.193,.029),(.22,-.048),(.277,-.127),(.31,.029),(.42,.061),(.42,-.073),(.52,-.127),(.54,.064)]
            return np.mean([evaluate(sign*u,v) for u,v in pairs],axis=0)
        left,right=side(-1),side(1)
        band=np.mean([evaluate(a,-.172) for a in np.linspace(-.42,.42,9)],axis=0)
        deep=np.mean([evaluate(a,.104) for a in np.linspace(-.26,.25,7)],axis=0)
        score=-10*clear-np.abs(left-.47)-np.abs(right-.31)-np.abs(band-.52)-.66*np.abs(deep-.075)
        print('Time',round(t,2),'clear options',np.count_nonzero(clear<.02))
        print('Score   x       z      occlusion    left    right   floor    upper')
        picked=[]
        for j in np.argsort(score)[::-1]:
            if all((x[j]-x[i])**2+(z[j]-z[i])**2>.028**2 for i in picked):
                picked.append(j)
                print(' '.join('%7.4f'%v[j] for v in [score,x,z,clear,left,right,band,deep]))
                if len(picked)==6:break

if __name__=='__main__':
    a=argparse.ArgumentParser()
    a.add_argument('file',type=Path)
    for k,v in vars(Cloud()).items():
        a.add_argument('--'+k,type=float,default=v)
    args=vars(a.parse_args())
    f=args.pop('file')
    Cloud(**args).positions(f)
