import {V,X,Y,Z,rotate,PI,TAU,DEG,clamp,curve,cubic,ease,gauss,profile,bump,sin,cos,mix} from '../core/motion.js';
import {frame} from '../core/frame.js';
import {atlasShot} from './song.js';
import {physicalTime,flight} from './flight.js';

// One performance, independent of the cutting pattern. The local frame
// used by the ocean solver is translated to the lip of the strait.
export const OPEN=49.11,SWEEP=54.669,SKIM=61.229,WELL=66.89,CEILING=72.714;
export const WATERLINE=V(89.51,54.17,-2.40);
const opening=t=>atlasShot(frame(t),t-44.36).whale;
const latest=t=>flight(physicalTime(t));
const performanceKeys=[
  // x y z | pitch yaw roll | stroke phase, effort
  [50.12, 6.39,5.516,.397, .271,-.024,-.079, 9.893,1.134],
  [51.18, 8.82,6.392,.573, .344,-.084,-.152,11.481,1.018],
  [52.74,12.842,7.546,1.316, .207,-.253,-.311,14.064,.83],
  [53.68,15.373,7.978,2.165, .141,-.272,-.207,15.624,.711],
  [54.669,18.109,8.528,2.812, .132,-.191,-.072,17.332,.643],
  [55.72,20.951,8.993,3.068,.146,-.063,.108,18.883,.716],
  [57.0,24.49,9.569,3.02,.227,.046,.251,21.15,.931],
  [58.16,28.094,10.497,2.74,.247,.136,.187,23.096,.82],
  [59.52,32.433,11.181,1.992,.127,.218,.069,25.137,.694],
  [61.229,37.72,11.479,.69,.042,.217,-.134,27.521,.636],
  [62.32,40.94,11.517,-.132,.011,.163,-.247,29.141,.711],
  [63.53,44.52,11.756,-.649,.093,.071,-.09,30.988,.862],
  [64.74,47.861,12.069,-.788,.133,.086,-.119,32.729,.901],
  [65.826,50.872,12.627,-1.083,.238,.191,-.306,34.446,1.019],
  [66.89,53.722,13.498,-1.688,.322,.294,-.461,36.117,1.118],
  [68.14,57.01,14.911,-2.681,.456,.354,-.621,37.951,1.042],
  [69.816,60.786,17.466,-4.409,.671,.408,-.714,40.403,1.136],
  [71.068,63.504,20.527,-5.688,.836,.233,-.649,42.348,1.164],
  [72.026,65.692,23.268,-5.964,.762,-.014,-.514,43.742,1.237],
  [72.741,67.679,25.826,-5.67,.712,-.164,-.409,44.817,1.293],
];
function knot(t){
  const take=t<=OPEN;
  const r=take?opening(t):latest(t);
  const p=take?r.position:r.position.clone().add(WATERLINE);
  return [t,...p.toArray(),r.pitch,r.yaw,r.roll,r.phase+(take?0:8*TAU),r.drive];
}
const route=curve([knot(49.052),knot(OPEN),...performanceKeys,knot(73),knot(73.052)]);
// Lift, sweep, reach, curving, caudal trim, roll input, asymmetry,
// snout, tail pitch, shoulder flexion, lumbar impulse, fluke lift.
const muscles=[
  [49.724, .102,-.032,.278, .076,-.096, .241,.186,.041,-.107,.13,.173,.123],
  [50.32, .211,-.067,.294, .171,-.085, .13,.257,.044,.034,.221,.181,.298],
  [51.16, .113,.067,.191, .204,-.097, .067,.204,.014,.064,.133,.094,.207],
  [52.51,-.189,.268,.077, .286,.051,-.161,-.117,-.047,.041,-.032,-.087,.041],
  [53.47,-.303,.157,.034, .206,.079,-.217,-.12,-.019,.067,.133,.066,0.],
  [54.669,-.219,.052,.147, .271,.031,-.136,.024,-.002,.016,.017,.041,.023],
  [55.63,-.096,.024,.181, .266,.084, .096,.114,.007,-.078,-.036,-.081,.126],
  [56.945,-.287,.128,.157, .193,.033, .327,.086,.021,.065,-.063,.113,.126],
  [58.71,.041,.251,.186, .212,-.071, .252,.116,.031,.082,.029,.067,.25],
  [60.07,.186,.183,.252, .141,-.062, .194,-.13,-.031,-.109,.083,.121,.014],
  [61.229,.056,.125,.164,.127,-.021,-.081,-.179,-.034,-.041,.049,.034,0.],
  [62.29,-.239,.289,.091,.052,.039,-.113,-.176,.021,.078,-.067,-.067,.124],
  [63.749,-.097,.067,.194,.096,.086,.127,.089,.035,-.061,.073,.019,.271],
  [64.537,.152,-.048,.231,.124,-.046,.186,.133,.022,-.083,.189,.076,.162],
  [65.51,.213,.032,.186,.272,-.073,-.049,.018,.031,.092,.033,.087,.16],
  [66.89,-.192,.227,.078,.425,.066,-.137,-.137,.021,.091,-.037,.119,.244],
  [68.11,-.107,.144,.137,.516,.078,-.266,-.263,.076,-.127,-.041,.241,.38],
  [69.79,.114,.038,.163,.453,-.123,-.124,.025,.11,.101,.083,.348,.681],
  [70.73,-.039,.093,.167,.173,-.031,.078,.053,.052,.049,.076,.234,.871],
  [71.679,-.21,.238,.119,-.037,.019,.18,.124,-.029,-.125,.01,.197,1.],
  [72.622,-.195,.278,.051,-.143,-.019,.171,-.013,-.007,-.037,.007,.036,1.]
];
function at(t){
  const w=t<=OPEN?opening(t):latest(t);
  return [t,w.spread,w.sweep,w.reach,w.turn,w.curl??0,w.bank,w.balance??0,
    w.head??0,w.trail??0,w.flap??0,w.impulse??0,w.rise??0];
}
const drive=curve([at(49.06),at(OPEN),...muscles,at(73),at(73.051)]);
const blink=(s,delay,w)=>.911*bump(delay,delay+w*.37,delay+w*.436,delay+w,s);
const visage=profile([
  // aperture, chart, fleck density, transient glow
  [49.11,.903,1.848,.602,.1068],
  [49.414,.79,2.371,.927,.238],
  [50.032,.857,1.973,.863,.167],
  [51.402,.914,1.296,.688,.041],
  [53.428,.884,.926,.486,.023],
  [54.669,.857,1.058,.599,.026],
  [57.002,.831,1.431,.799,.066],
  [59.464,.872,1.146,.637,.041],
  [61.229,.927,1.443,.718,.016],
  [63.011,.918,1.128,.654,.073],
  [65.907,.864,1.496,.827,.086],
  [67.041,.832,1.438,.849,.074],
  [69.742,.863,1.104,.791,.117],
  [71.501,.873,.849,.616,.032],
  [73.35,.786,1.015,.697,.058],
  [76.79,.659,1.311,.924,.171],
  [78.25,.731,1.024,.74,0]
]);
export const oceanWorld=t=>latest(t).position.clone().add(WATERLINE);
export function journey(t,absolute=true){
  let w;
  if(t<OPEN)return opening(t);
  if(t<73){
    const [x,y,z,pitch,yaw,roll,phase,effort]=route(t);
    const [spread,sweep,reach,turn,curl,bank,balance,head,trail,flap,impulse,rise]=drive(t);
    const count=ease(OPEN,73,t);
    const rotation=rotate(Y,yaw).multiply(rotate(Z,pitch)).multiply(rotate(X,roll));
    w={position:V(x,y,z),rotation,pitch,yaw,roll,phase,drive:effort,spread,sweep,reach,turn,curl,
      bank,balance,head,trail,flap,impulse,rise,air:0,fold:0,wet:0,shatter:0,awake:1,gold:1,
      // Bring non-integral wave harmonics back into the hydrodynamic time base.
      finPhase:-TAU*.36*count,swayPhase:-TAU*.16*count,
      starboard:.115*gauss(t,64.824,.671)-.093*gauss(t,62.166,.732),
      port:.091*gauss(t,50.34,1.17)*cubic(OPEN,49.84,t)-.118*gauss(t,68.435,1.147)};
    if(!absolute)w.position.sub(WATERLINE);
  }else{
    w=latest(t);
    if(absolute)w.position.add(WATERLINE);
  }
  const [open,chart,pattern,flame]=visage(t);
  const lid=.964-.063*bump(52.1,53.1,53.9,55.16,t)-blink(t,53.173,.619)-blink(t,65.103,.562)-.496*ease(76.664,78.433,t);
  const effort=bump(62.9,66.844,72.36,74.915,t);
  Object.assign(w,{
    open,lid:clamp(lid,.021,1.),chart,pattern,flame,awake:1,
    breath:.401*sin((t-49.11)*1.059-1.082)+.214*effort,
    front:mix(.706,1,cubic(OPEN,49.979,t)),fever:1.225*(1.-cubic(OPEN,50.047,t)),
    lookX:-.016+.011*sin((t-49.11)*.575),lookY:.009+.003*cos((t-49.11)*.784),
    gold:.975-.163*bump(50.2,54.3,67.3,71.1,t),wet:ease(74.36,78.25,t)
  });
  return w;
}
