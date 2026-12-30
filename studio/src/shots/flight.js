// The same continuous pose drives the water boundary and the final camera.
// t is film time. tau is physical time around the breach, in seconds.
import {V,Q,X,Y,Z,rotate,curve,profile,scalar,clamp,PI,TAU,DEG,cubic,ease,sin,cos,gauss,bump,mix} from '../core/motion.js';

export const BREACH=78.25;
const speedRamp=curve([
  [73,-2.25],[75.5,-1.01],[76.9,-.39],[77.8,-.110],[78.25,0],
  [79.55,.403],[81.55,1.045],[83.9,1.75],[85.8,2.244],[88.3,3.068],
  [91.2,4.38],[96.5,7.55],[100,9.6]
],{shape:true});
export function physicalTime(time){return speedRamp(time)[0];}

// After the last stroke the back arches and the flippers trail the shoulders.
// At the apex support changes from water to air as the coat of light peels off.
const orientation=curve([
  [-2.5,39.5,-10.,-24.],[-1.3,47.7,-9.,-13.],[-.45,53.5,-7.,-7.],
  [.0,52.25,-6.5,-3.],[.28,51.44,-5.2,2.5],[.55,48.05,-4.7,10.],
  [.84,43.1,-4.,17.],[1.12,36.4,-2.,21.3],[1.45,28.25,.37,19.33],
  [1.91,16.95,3.75,12.7],[2.36,7.01,6.82,3.5],[2.94,.4,7.36,-8.55],
  [3.43,-2.10,6.,-18.],[4.52,-4.15,-1.,-21.],
  [5.71,1.68,-13.,-9.],[7.22,9.77,-29.,16.5],[9.86,14.10,-43.5,29.]
],{tension:.07});
const center=curve([
  [-2.5,-22.74,-29.4,-3.44],[-1.5,-15.55,-20.89,-2.13],
  [-.8,-10.11,-14.10,-1.16],[-.4,-6.989,-9.637,-.72],
  [0,-3.799,-4.915,-.39],[.4,-.517,-.196,-.03],[.77,2.681,3.971,.24],
  [1.12,5.931,7.273,.397],[1.47,9.35,9.684,.427],[1.82,12.89,11.19,.284],
  [2.18,16.56,11.905,-.026],[2.52,20.21,12.202,-.403],
  [3.09,26.54,12.285,-1.049],[3.85,35.42,11.784,-1.85],
  [4.57,43.49,11.171,-2.04],[5.84,57.46,11.65,-.73],
  [7.40,73.3,16.23,5.95],[9.75,92.78,30.01,20.26]
]);
const performance=curve([
  // time, undulation phase, effort, lower back, flipper elevation, sweep, incidence
  [-2.5,-5.8,1.29,-.025,-.196,.264,.04],
  [-1.47,-2.81,1.32,-.025,-.178,.312,.07],
  [-.82,-.79,1.43,-.084,-.133,.361,.02],
  [-.331,.757,1.39,-.068,-.112,.345,.11],
  [.00,1.806,1.24,.011,-.093,.334,.07],
  [.37,2.955,1.16,.032,-.064,.285,.06],
  [.693,3.94,1.07,.031,-.074,.259,.08],
  [1.04,4.86,.816,.09,-.06,.196,.124],
  [1.36,5.642,.67,.194,-.037,.113,.164],
  [1.8,6.473,.432,.275,.039,.013,.274],
  [2.13,6.99,.32,.253,.133,-.057,.345],
  [2.57,7.536,.29,.172,.232,-.091,.288],
  [3.27,8.117,.323,.041,.16,-.071,.11],
  [4.10,8.816,.407,-.064,-.058,.009,.053],
  [5.58,10.257,.499,-.049,-.23,.109,.065],
  [6.9,11.751,.639,.086,-.02,.122,.188],
  [9.75,15.23,.47,.162,.22,.017,.244]
],{shape:true});

// After the trailing edge of both flukes clears the water the near blade
// makes a low recovery, fans out and turns into the light. The far blade
// leads it. Keep the submerged collider path unchanged through release.
// pitch, yaw, roll, sweep, right/left lift, lower back, head
const arcing=curve([
 [1.30, .0, .0, .0, .0, .0, .0, .0, .0],
 [1.466, .0, .0, .0, .0, .0, .0, .0, .0],
 [1.78, 1.4,-4.8, 9.3, .12,-.469,.041, .004, .047],
 [2.12, 3.7,-12.3,15.67,.157,-.623,.107,.06, .041],
 [2.56, 6.2,-16.7,14.864,.316,-.387,.138,.13,-.052],
 [3.10, 8.81,-13.4,1.94,.348,-.046,.113,.057,-.125],
 [3.73, 9.04,-8.6,-3.51,.196,.085,.073,-.052,-.061],
 [4.07, 10.43,-6.6,-4.9,.116,.121,.036,-.112,.056],
 [4.72, 13.07,-2.7,-.6,.029,.065,-.092,-.169,.126],
 [5.63, 12.91,-5.73,3.6,.126,-.11,-.091,-.134,.077],
 [6.95, 6.37,-3.41,3.24,.179,-.19,-.136,-.036,.037],
 [8.36, 0.,0.,0.,0.,0.,0.,0.,0.]
],{shape:true});

export function flight(tau) {
  const position=V(...center(tau));
  const [pt,yw,rt]=orientation(tau);
  const [phase,drive,curl,spread,sweep,reach]=performance(tau);
  const [lift,drift,cant,swept,near,far,arch,chin]=arcing(tau);
  const pitch=(pt+lift)*DEG, yaw=(yw+drift)*DEG, roll=(rt+cant)*DEG;
  const rotation=rotate(Y,yaw).multiply(rotate(Z,pitch)).multiply(rotate(X,roll));
  const air=ease(.198,1.48,tau);
  const wet=1.-ease(1.87,4.90,tau);
  const shatter=ease(4.36,8.58,tau);
  return {
    position,rotation,pitch,yaw,roll,phase,drive,curl:curl+arch,spread,sweep:sweep+swept,reach,
    air,wet,shatter,
    balance:.35*sin(.95*tau-.78),rise:cubic(1.67,-.14,tau),
    turn:-.15+.34*cubic(.8,2.9,tau)-.5*cubic(3.71,7.18,tau),
    bank:.27*sin(1.51*tau-.30)+.20*gauss(tau,.77,.56),
    port:.058*gauss(tau,1.2,.44)+far,starboard:-.16*gauss(tau,.849,.49)+near,
    trail:.13*gauss(tau,1.56,.61)-.095*gauss(tau,2.46,.72),
    head:.031*gauss(tau,.51,.47)-.053*gauss(tau,1.43,.73)+chin,
    impulse:.35*gauss(tau,.78,.29),
    awake:1,pattern:.74+.49*shatter,gold:.779+.221*air,flame:shatter*3.
  };
}
