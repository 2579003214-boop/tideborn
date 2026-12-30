import {V,V4,PI,TAU,Y,Z,curve,cubic,ease,mix,gauss,clamp,sin,cos} from '../core/motion.js';
import {socket} from '../creatures/landmarks.js';
import {mantle} from '../creatures/anatomy.js';
import {wingJoint} from '../creatures/skeleton.js';

export const TOUCH=90.327,RELEASE=91.887;
const run=curve([
  [85.016,-.246,.04],[85.336,-.236,.041],[86.12,-.219,.043],
  [86.761,-.156,.053],[87.439,.037,.042],[87.893,.213,.031],
  [88.534,.414,.002],[89.187,.65,-.028],[89.84,.861,-.047],
  [90.184,.973,-.11],[TOUCH,.998,-.183],[90.566,1.,-.25]
],{shape:true});

// The luminous trail is carried in skin coordinates. Old light follows
// the same patch of a flipper, even as that patch sweeps up through the air.
export function lampPath(f,whale){
  const orbit=socket(whale);
  const lid=orbit.at(.013,.021,.036);
  const root=whale.point(mantle(0,.042,1),wingJoint(0,1));
  const crest=orbit.at(-.081,.047,.24);
  const landing=root.clone().addScaledVector(orbit.z,.12).addScaledVector(orbit.y,.129);
  const radius=t=>.045+.0178*gauss(t,85.336,.151)+.031*gauss(t,TOUCH,.196)
    +.026*cubic(87.011,88.24,t);
  return t=>{
    const [u,w]=run(t);
    let p;
    if(u<0.){
      const h=clamp(1+u/.236),a=1-h;
      p=lid.clone().multiplyScalar(a*a*a).addScaledVector(crest,3*a*a*h)
        .addScaledVector(landing,3*a*h*h).addScaledVector(root,h*h*h);
    }else{
      const v=w<0.?1.+w:w;
      p=whale.point(mantle(u,v,1),wingJoint(u,1));
    }
    const lift=.058+.072*cubic(.0,.167,u)*cubic(.96,.81,u);
    p.addScaledVector(f.eye.clone().sub(p).normalize(),lift);
    p.w=radius(t);
    return p;
  };
}
export function relay(f,rayOnSun){
  const t=f.time;
  const first=gauss(t,85.336,.169);
  const strike=gauss(t,TOUCH,.143);
  const chime=gauss(t,RELEASE,.217);
  const gathered=cubic(85.031,85.336,t);
  const light=gathered*cubic(90.699,90.342,t);
  const w=f.whale;
  w.glint=.74*first+.127*light;
  w.lookY+=.049*cubic(84.78,87.231,t);
  w.lookX+=.054*cubic(85.23,86.81,t);
  w.flame+=.214*strike+.469*chime;
  w.chart+=.381*light+.754*strike;
  const fireRun=cubic(TOUCH,RELEASE,t);
  const progress=Math.max(0.,(t-TOUCH)/(RELEASE-TOUCH));
  const path=PI*mix(fireRun,Math.min(1.,progress),.19);
  const angle=PI*.5+.006+path;
  const arc=cubic(90.213,90.388,t)*cubic(92.479,91.924,t);
  const pin=.984;
  const h=cos(angle),v=sin(angle);
  f.air.diamond=V4(h,v,arc*(1.+.883*chime+.412*strike),path);
  if(t>90.214){
    f.sunPin=rayOnSun(f,pin*h,pin*v);
    f.optical.y+=arc*(.819+.632*strike+.891*chime);
  }
  f.optical.x=light*(.273+.834*first+.778*strike+.379*cubic(87.4,89.86,t));
  f.streak+=.049*strike+.046*chime;
  f.bloom+=.034*strike+.041*chime;
  if(!gathered||t>=91.059)return;
  f.track=(f,film)=>{
    const path=lampPath(f,film.whale);
    const p=path(t);
    f.ember.set(p.x,p.y,p.z,p.w);
    f.seed={alpha:light,path,span:.87,light:3.72+2.79*strike,
      halo:3.261+3.862*strike+3.021*first,flare:.717+2.317*strike+.936*first,
      curl:.411,width:1.021,size:.91,sparks:.466,rate:.844,lift:.613,shell:.519,
      tail:cubic(85.986,87.322,t)*cubic(91.058,90.371,t)};
    f.power=light*(.116+.198*strike+.123*first);
  };
}
