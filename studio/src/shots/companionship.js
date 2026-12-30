import {V,V4,PI,TAU,cos,sin,gauss,bump,curve,cubic,ease,mix,clamp} from '../core/motion.js';
import {voyage,putCamera} from './passage.js';
import {SKIM,WELL} from './currentRider.js';
import {mantle,hidePoint} from '../creatures/anatomy.js';
import {wingJoint,backJoint} from '../creatures/skeleton.js';
import {socket} from '../creatures/landmarks.js';

const hand=curve([
  // eye, focus mark, field, roll, focus correction, iris
  [61.229, -4.167, .406,5.867,-1.132,.183,4.536,34.547,-.193,.836,.0136],
  [61.619, -3.018, .579,5.601,-.989,-.263,4.288,34.145,-.218,.928,.0141],
  [62.219, -1.782, .117,4.636,-.117,-.857,3.257,36.135,-.277,.879,.0121],
  [62.832, -.499,-.131,4.588,.529,-.721,2.621,38.521,-.238,.835,.0107],
  [63.419, 1.135,-.213,4.919,.819,-.294,2.369,40.136,-.121,.911,.0097],
  [64.014, 2.168,.126,4.799,1.031,.131,1.823,41.718,.057,.979,.0087],
  [64.621, 2.781,.778,4.581,1.263,.531,1.684,42.816,.216,1.067,.0089],
  [65.219, 3.221,1.162,4.696,1.711,.824,1.283,41.041,.263,1.046,.0092],
  [65.819, 4.269,1.697,5.317,2.048,1.082,.816,39.719,.188,1.012,.0078],
  [66.375,5.468,1.932,5.826,2.169,1.221,.454,37.948,.087,.996,.0067],
  [66.89,6.497,2.11,6.321,2.219,1.247,.114,36.719,-.063,.944,.0061]
]);
export function skimming(f){
  voyage(f);
  const t=f.time;
  f.cut=SKIM;f.local=t-SKIM;f.shot='skim';
  // The camera catches the flank of one school, then racks to the eye.
  f.shutter=.00974-.00724*gauss(t,63.056,.482);
  putCamera(f,hand);
  const pass=gauss(t,61.683,.533);
  const upstroke=bump(62.786,64.581,65.219,66.89,t);
  f.near=.023;
  f.reef={glow:1.28,flowers:.384,far:1,coral:.719,light:1.63};
  f.sun.set(-.731,.868,-.527).normalize();
  f.rift=V4(55.151,10.89,.541,.476);
  f.haze.set(.066,.037,.026);
  f.horizon.set(.0047,.0421,.0676);
  f.veil.set(.051,.324,.479);
  f.deep.set(.000163,.000743,.00421);
  f.key.set(.698,2.52,3.451);
  f.ambient.set(.053,.168,.221);
  f.beams=1.381+.279*upstroke;
  f.region=2.344;
  f.exposure=.674+.048*upstroke;
  f.bloom=.267+.064*pass;
  f.threshold=.246;
  f.streak=.066;
  f.vignette=.491;
  f.optical=V4(0,0,-.073,.194);
  f.plankton={scale:.478,density:.879,size:1.114,light:1.367,warm:.37,drift:.712,shutter:1.241,focus:.84};
  f.wake={thread:.21,fleck:.197,width:.677,warm:.961,glass:.973};
  const field=cubic(63.42,65.991,t);
  f.school={escort:true,light:2.54+.151*field,glint:1.77-.09*field,lod:1.184,fire:0,pulse:.612+.144*field};
  f.track=(f,{whale})=>{
    const glass=gauss(t,63.056,.304);
    f.focus-=.481*glass;
    f.aperture-=.00139*glass;
    const view=f.at.clone().sub(f.eye).normalize();
    const cornea=socket(whale).at(0,0,0).sub(f.eye).dot(view);
    f.focus=mix(f.focus,cornea,.967*cubic(63.321,63.912,t));
    if(!f.school)return;
    function mark(p,j,r){
      const a=whale.point(p,j);
      return V4(a.x,a.y,a.z,r);
    }
    const wing=(u,r)=>mark(mantle(u,.144),wingJoint(u,1),r);
    const body=(u,v,r)=>mark(hidePoint(u,v),backJoint(u),r);
    f.school.reflectors=[wing(.931,.373),wing(.576,.769),wing(.086,.603),
      body(.254,.235,.589),body(.061,.211,.362)];
  };
  return f;
}
