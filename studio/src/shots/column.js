import {V,V4,X,Y,Z,cos,sin,curve,profile,clamp,cubic,ease,gauss,bump,mix,TAU} from '../core/motion.js';
import {voyage,putCamera} from './passage.js';
import {WATERLINE,WELL,CEILING} from './currentRider.js';
import {eclipse,refracted,inlet,airClock} from './eclipse.js';
import {beadStreams} from '../sea/pearls.js';

const spiral=curve([
  [66.890, 2.112,-10.613,20.411, -.841,.617,-.411,36.612,-.076,.971,.0022],
  [67.638, 1.177,-12.039,19.294, -1.074,.101,-.313,37.082,-.114,.976,.0022],
  [68.511,-.242,-14.427,17.664, -1.271,-.156,-.118,38.273,-.168,.981,.0023],
  [69.491,-1.716,-17.629,15.764, -1.143,-.349,-.236,39.175,-.226,.97,.0025],
  [70.413,-1.497,-19.411,13.546, -1.225,-.848,-.502,40.427,-.33,.956,.0029],
  [71.283,.144,-20.312,10.434, -1.598,-1.528,-.689,42.372,-.409,.946,.0032],
  [72.014,1.914,-20.741,7.726, -2.079,-2.095,-.678,44.886,-.451,.957,.0033],
  [72.714,3.774,-20.794,5.007, -2.536,-2.386,-.595,47.101,-.472,.964,.0037]
]);
export function azure(f){
  voyage(f);
  const t=f.time;
  const sky=eclipse({time:t});
  const glare=.42+.58*cubic(67.648,71.956,t);
  const cross=gauss(t,68.488,.751);
  f.sun=refracted(sky.sun);
  f.sunSize=sky.sunSize;
  f.air=sky.air;
  f.dawn=1.144+.403*glare;
  f.window={...inlet(t),datum:WATERLINE,exterior:sky,radiance:1,gold:1.683*glare-.23*cross,
    light:V4(1.601,.618-.25*cross,.947,.09)};
  f.near=.045;
  f.shadowWidth=29.147;
  f.shadowAt.copy(f.whale.position);
  f.haze.set(.035,.024,.022);
  f.horizon.set(.00461,.0413,.069);
  f.veil.set(.033,.126,.197);
  f.key.set(.821,1.942,2.571).lerp(V(4.638,2.194,1.332),glare);
  f.ambient.set(.048,.126,.163);
  f.deep.set(.000084,.000627,.00149);
  f.range=112;
  f.region=2.019;
  f.beams=.872;
  f.exposure=.658+.029*cross;
  f.contrast=1.133;
  f.bloom=.321;
  f.streak=.061;
  f.threshold=.219;
  f.optical=V4(0,0,.016,.32);
  f.wake={thread:.429,fleck:.391,width:.913,warm:.978,glass:.846};
  f.plankton={scale:1.23,density:.93,light:1.514,size:1.178,drift:.623,shutter:1.128,warm:.16,focus:.781,near:1.346};
  return f;
}
export function column(f){
  azure(f);
  const t=f.time;
  f.cut=WELL;f.shot='column';f.local=t-WELL;
  putCamera(f,spiral);
  f.up.set(0,.79,.613).normalize();
  f.reef={glow:1.716,flowers:.34,far:1,coral:.673,light:1.91};
  f.rift=V4(53,18,.162,.79);
  return f;
}

export const STILL=77.463;
const skimRail=curve([
  // In the whale's moving frame, sweeping forward over the flanks
  // as the distance to the surface collapses.
  [72.714,-13.917,11.788,9.426, -1.699,-.771,-.436,40.71,-.242,.926,.0037],
  [73.261,-12.242,9.91,7.691, -.934,-.543,-.376,40.54,-.212,.902,.0039],
  [73.81,-10.081,7.338,5.523, .001,-.119,-.315,41.28,-.166,.849,.0041],
  [74.479,-7.153,4.889,3.27, 1.129,.553,-.148,43.716,-.104,.794,.0043],
  [75.052,-4.849,3.542,1.866, 2.207,1.184,.112,45.221,-.047,.717,.0047],
  [75.618,-2.486,2.751,1.239, 3.533,1.326,.021,46.38,.024,.701,.0051],
  [76.263,.18,2.145,1.17, 4.858,.869,-.169,47.66,.075,.822,.0054],
  [76.875,2.027,1.763,1.539, 5.601,.694,-.124,46.137,.124,.936,.0058],
  [77.463,3.371,1.407,2.138, 6.037,.651,-.043,43.387,.174,.977,.0061]
]);
export function rush(f){
  azure(f);
  const t=f.time,w=f.whale;
  f.cut=CEILING;f.local=t-CEILING;f.shot='rush';
  const [x,y,z,a,b,c,angle,roll,focus,stop]=skimRail(t);
  const local=(x,y,z)=>V(x,y,z).applyQuaternion(w.rotation).add(w.position);
  f.eye=local(x,y,z);
  f.at=local(a,b,c);
  f.up=V(0,1,0).applyQuaternion(w.rotation);
  f.fov=angle;f.roll=roll;
  f.focus=f.at.distanceTo(f.eye)*focus;
  f.aperture=stop;
  f.reef={glow:1.417,flowers:.26,far:1,coral:.53,light:1.76};
  f.near=.026;
  const quick=cubic(73.679,75.517,t);
  const flicker=gauss(t,74.873,.661);
  f.plankton={scale:.536,near:.186,density:.953,light:1.697,size:1.61,
    drift:.76,shutter:1.43+1.06*quick,warm:.19,focus:.983,vx:-3.14,vy:-4.17,vz:-.38};
  f.bubbles={light:1.42};
  f.key.lerp(V(3.31,1.817,1.471),.33+.67*quick);
  f.threshold=.231+.108*quick;
  f.bloom=.31-.061*quick;
  f.pearls=1.619+.438*quick;
  w.chart+=.428*flicker;
  w.flame+=.051*flicker;
  f.beams=1.063-.261*quick;
  f.track=(f,{whale})=>{
    if(f.bubbles)f.bubbles.extras=group=>beadStreams(group,airClock(t)-4.71,f,whale,f.pearls);
  };
  return f;
}
