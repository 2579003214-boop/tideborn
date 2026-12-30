import {V,V4,PI,TAU,curve,sin,cos,cubic,ease,gauss,mix} from '../core/motion.js';
import {aurora,frameSun,sunRay} from './sunward.js';
import {relay} from './relay.js';
import {RETURN,SHORE} from './breach.js';
import {cornea} from '../creatures/landmarks.js';

export const CALL=95.782;
const follow=curve([
 // t, station, height, out, depth, vfov, roll, gate U/V, moon U/V
 [91.461,-7.48,.1,.04,10.837,32.49,-.03,.462,.512,.384,.817],
 [91.891,-6.974,.263,.05,11.456,32.59,-.086,.518,.581,.389,.703],
 [92.366,-6.117,.276,.16,10.416,31.421,-.091,.513,.525,.315,.632],
 [93.027,-4.287,.257,.33,9.516,30.446,-.113,.493,.517,.224,.497],
 [93.798,-1.873,.148,.61,8.757,29.117,-.124,.486,.51,.131,.362],
 [94.626,.259,.156,1.16,8.642,28.49,-.061,.511,.514,.081,.31],
 [95.248,1.16,.249,1.356,8.97,28.353,.003,.538,.512,.059,.306],
 [95.782,1.615,.343,1.731,9.724,29.746,.048,.551,.466,.031,.324],
 [96.321,2.062,.413,2.036,10.916,31.81,.074,.577,.436,-.005,.351]
]);
const parting=curve([
 [95.782,28.992,25.244,-.039,.645,.408,.129,.774],
 [96.512,30.46,25.832,-.037,.654,.398,.154,.747],
 [97.628,33.31,27.893,-.02,.658,.408,.263,.653],
 [98.461,36.41,29.473,.003,.662,.423,.435,.547],
 [99.12,39.136,31.374,.01,.677,.429,.536,.454]
]);
export function restoration(f){
  aurora(f);
  const t=f.time;
  const w=f.whale;
  const a=f.air;
  const part=t>=CALL;
  const h=t-RETURN;
  f.cut=part?CALL:RETURN;f.local=t-f.cut;
  f.shot=part?'flight':'moult';
  if(t<92.487)relay(f,sunRay);
  const light=cubic(91.891,95.812,t);
  const open=ease(92.253,97.651,t);
  const toward=ease(94.826,99.117,t);
  w.moult=h;
  f.terns={release:true};
  f.shutter=part?1/84:1/96;
  f.leaf=V4(3.294+1.416*cubic(95.558,96.088,t),1.+.057*cubic(95.54,95.912,t),.916,2.275);
  const weave=ease(92.749,94.292,t)*(1.-ease(95.243,95.988,t));
  w.silk=1.73+.73*weave;
  f.leaf.x-=.327*weave;
  f.leaf.y-=.024*weave;
  w.shatter=.84*light;
  w.glint=.353+.711*gauss(t,95.275,.319);
  w.blink=.593*gauss(t,94.729,.179);
  w.lid=.918-.163*cubic(94.739,95.349,t);
  w.lookY=.056+.019*light;
  w.lookX=.046-.078*light;
  w.flame=.152+.794*gauss(t,91.887,.174)+.982*light;
  w.breath=.07;
  f.haar.x=.236+.451*open;
  f.air.cloud.y+=.071*open;
  f.air.cirrus.x+=.029*open;
  a.luminous.x*=1.-.388*cubic(91.926,94.037,t);
  f.optical.w=.511+.248*open;
  f.streak+=.006*light;
  f.vignette+=.049*light;
  f.contrast+=.036*light;
  f.exposure-=.079*light;
  f.aperture=.0054;
  if(!part){
    const [x,y,z,...camera]=follow(t);
    const center=V(x,y,z).applyQuaternion(w.rotation).add(w.position);
    frameSun(f,center,...camera);
    f.near=.043;
    f.focus+=.46-.759*cubic(92.317,94.331,t);
    // Increase depth of field as the opaque body becomes transparent.
    // Filaments and the young terns behind them can be read together.
    f.aperture=mix(.0054,.00307,ease(92.856,94.647,t))+.00053*cubic(94.991,95.774,t);
  }else{
    f.sunSize=.062+.002*toward;
    a.luminous.x*=.82;
    a.aureole.multiplyScalar(.837);
    const center=cornea.clone().applyQuaternion(w.rotation).add(w.position);
    frameSun(f,center,...parting(t));
    f.aperture=.0021;
    f.contrast-=.067*toward;
  }
  return f;
}
