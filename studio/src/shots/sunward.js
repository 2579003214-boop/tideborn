import {V,V4,Y,DEG,sin,cos,curve,cubic,ease,mix,clamp,bump,gauss} from '../core/motion.js';
import {airborne,SUNWARD,RETURN,SHORE} from './breach.js';
import {physicalTime} from './flight.js';
import {azimuth} from './dawn.js';
import {relay} from './relay.js';

// The take is constrained by two moving screen marks, the whale's ribcage
// and the solar centre. Solve the actual dolly position accounting for roll.
// No part of the animal or the sky is translated in screen space.
export function frameSun(f,centre,depth,fov,roll,x,y,sx,sy){
  const r=2*Math.tan(.5*DEG*fov);
  const a=cos(roll),b=sin(roll);
  const plane=(u,v)=>[r*(2.32*(u-.5)*a-(.5-v)*b),r*(2.32*(u-.5)*b+(.5-v)*a)];
  const [dx,dy]=plane(sx,sy);
  const S=f.sun;
  const pitch=Math.asin(clamp(S.y*Math.sqrt(1.+dx*dx/(1.+dy*dy)),-1,1))-Math.atan(dy);
  const yaw=Math.atan2(S.x,-S.z)-Math.atan2(dx,cos(pitch)-dy*sin(pitch));
  const F=azimuth(yaw,pitch);
  const R=V(cos(yaw),0,sin(yaw)),U=V().crossVectors(R,F);
  const [px,py]=plane(x,y);
  f.eye=centre.clone().addScaledVector(F,-depth)
    .addScaledVector(R,-depth*px).addScaledVector(U,-depth*py);
  f.at=f.eye.clone().addScaledVector(F,depth);
  f.fov=fov;f.roll=roll;
  f.focus=depth;
  return f;
}
export function sunRay(f,h,v){
  const S=f.sun;
  const T=V(-S.z,0,S.x).normalize(),B=V().crossVectors(T,S);
  const x=h*sin(f.sunSize),y=v*sin(f.sunSize);
  return S.clone().multiplyScalar(Math.sqrt(Math.max(0,1-x*x-y*y))).addScaledVector(T,x).addScaledVector(B,y);
}

const takes=curve([
  // seconds, eye depth, vertical field, roll, centre U/V, sun U/V
  [83.41,26.272,28.163,-.023,.388,.484,.783,.337],
  [83.84,26.986,27.53,-.021,.382,.471,.767,.341],
  [84.68,28.346,26.439,-.017,.384,.462,.729,.351],
  [85.74,30.74,24.876,-.011,.401,.467,.672,.376],
  [86.91,33.143,22.992,-.016,.428,.476,.606,.409],
  [87.92,34.122,21.766,-.028,.454,.466,.569,.433],
  [88.83,34.617,20.198,-.023,.475,.47,.534,.454],
  [89.61,34.886,18.952,-.011,.492,.478,.507,.469],
  [90.335,35.169,18.126,.002,.511,.486,.491,.484],
  [91.13,35.394,17.993,.016,.533,.486,.462,.496],
  [91.891,35.454,18.473,.026,.556,.474,.442,.502],
  [92.64,35.287,19.216,.036,.57,.452,.429,.519]
]);
export function aurora(f){
  airborne(f);
  const t=f.time, tau=physicalTime(t);
  const pool=ease(83.84,90.79,t),bright=ease(90.586,98.396,t);
  const reach=ease(84.23,94.8,t);
  const w=f.whale;
  const a=f.air;
  // The moon stays nocturnal. Let the white light of the annulus be the
  // only full highlight until the seed returns to it.
  a.eclipse.set(.013-.027*pool+.184*bright,.032-.024*pool+2.446*bright,.958+.008*pool-.058*bright,1.286);
  a.luminous.set(9.893+1.274*pool+.497*bright,.117*(1.-bright),.941+.059*bright,.977*(1.-bright));
  a.solar.set(1.,.723,.372).lerp(V(1.,.778,.447),bright);
  a.aureole.set(.143,.064,.025).lerp(V(.079,.047,.017),pool).lerp(V(.635,.207,.089),bright);
  a.base.set(.004,.011,.039).lerp(V(.016,.022,.064),bright);
  a.key.set(.787,.467,.281).lerp(V(.593,.391,.276),pool).lerp(V(1.433,.492,.237),bright);
  a.horizon.set(.091,.101,.193).lerp(V(.766,.351,.187),bright);
  a.cirrus.set(.134,.543,0,1);
  a.focus=true;
  a.cloud.y+=.043*pool;
  f.sunSize=.106+.01441*pool-.029*bright;
  f.ambient.set(.092,.121,.211).lerp(V(.347,.324,.421),bright);
  f.key.set(2.461,1.364,.679).lerp(V(3.041,1.728,.838),bright);
  f.veil.set(.03,.117,.238).lerp(V(.318,.243,.367),bright);
  f.horizon.set(.113,.211,.311).lerp(V(1.316,.591,.381),bright);
  f.deep.set(.004,.021,.089).lerp(V(.018,.046,.137),bright);
  f.under=0;
  f.haar.set(.423-.276*pool+.613*bright,.813,.656,.544+.456*bright);
  w.pattern*=1.147+.281*reach;
  w.chart*=1.+.273*pool;
  f.optical=V4(0,.157+.374*bright,.017,.437+.39*bright);
  f.sunPin=sunRay(f,.291,-.923+1.12*bright);
  f.exposure=.464+.066*bright;
  f.bloom=.177+.029*pool;
  f.scatter=.813;
  f.threshold=.438;
  f.streak=.049+.011*reach;
  f.diffuse=.056;
  f.fringe=.000933;
  f.distort=.013;
  f.saturation=1.12;
  f.contrast=1.136;
  f.vignette=.338;
  f.near=.083;
  f.far=2250;
  // Flight clears before the last residual swell. Let the flood envelope
  // in FloodField.set reach zero before its time uniform is disconnected.
  if(tau>3.901)f.breach=null;
  else {
    const detach=cubic(1.598,2.286,tau);
    const remnant=cubic(2.294,3.532,tau);
    Object.assign(f.breach,{
      shell:(.716-.572*detach)*(1.-remnant),layers:.394-.095*detach,
      drops:(.507+.067*detach)*(1.-remnant),mist:(.372-.058*detach)*(1.-remnant),
      bow:.629*(1.-remnant)
    });
  }
  return f;
}
export function sunward(f){
  aurora(f);
  const t=f.time;
  f.cut=SUNWARD;f.local=t-SUNWARD;f.shot='sunward';
  const w=f.whale;
  const centre=V(-1.447,-.13,.0).applyQuaternion(w.rotation).add(w.position);
  w.moult=t-RETURN;
  frameSun(f,centre,...takes(t));
  if(f.breach)f.breach.pursuit=V(10.76,1.41,-.794);
  f.aperture=.0013;
  relay(f,sunRay);
  return f;
}
