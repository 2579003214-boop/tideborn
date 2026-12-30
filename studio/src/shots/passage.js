import {V,V4,X,Y,Z,PI,DEG,TAU,sin,cos,clamp,ease,cubic,bump,mix,gauss,curve,profile} from '../core/motion.js';
import {journey,OPEN,SWEEP,SKIM,WATERLINE} from './currentRider.js';
import {backJoint,wingJoint} from '../creatures/skeleton.js';
import {Uat,hidePoint} from '../creatures/anatomy.js';
import {twilight} from '../creatures/migration.js';

const bow=curve([
  // relative world eye, aim, vertical field, bank, focus fraction, stop
  [49.11,14.907,1.863,2.315,1.483,.338,.064,24.986,.036,.846,.0027],
  [49.73,14.114,2.126,3.272,1.511,.446,.268,25.601,.013,.819,.0028],
  [50.494,13.451,2.519,4.672,1.639,.672,.562,26.93,-.053,.807,.0032],
  [51.19,12.376,2.361,5.841,1.784,.664,.786,29.02,-.112,.812,.0037],
  [51.978,11.216,1.256,6.948,1.886,.576,.757,31.649,-.173,.84,.0036],
  [52.721,9.774,-.841,7.474,1.571,.381,.536,33.71,-.197,.819,.0039],
  [53.512,7.628,-3.171,7.236,1.341,-.132,.571,37.161,-.191,.851,.0049],
  [54.099,5.762,-3.974,6.623,.897,-.36,.976,42.763,-.157,.841,.0059],
  [54.669,4.131,-3.58,6.171,.026,-.548,1.391,46.29,-.123,.776,.0074]
]);
const panorama=curve([
  [54.669, 6.677,-3.33,31.141, -2.196,.989,-.42,32.113,.033,1.017,.0031],
  [55.653, 4.718,-3.89,24.17, -1.746,.413,-.08,32.381,.051,1.01,.0028],
  [56.974, 2.564,-4.243,17.92,-1.404,.054,0,34.411,.076,.977,.0033],
  [58.032,1.361,-4.211,14.664,-1.174,.072,.113,36.776,.094,.975,.0041],
  [59.362,-.486,-3.948,12.143,-1.312,.071,.261,40.729,.026,.941,.0056],
  [60.486,-4.439,-2.641,9.147,-1.426,.071,.564,43.479,-.107,.883,.0061],
  [61.229,-7.643,-1.53,6.928,-1.171,-.131,.977,42.613,-.201,.821,.0069]
]);
export function putCamera(f,rail){
  const [x,y,z,a,b,c,lens,roll,fraction,stop]=rail(f.time);
  const p=f.whale.position;
  f.eye=V(x,y,z).add(p);
  f.at=V(a,b,c).add(p);
  f.fov=lens;f.roll=roll;
  f.focus=f.at.distanceTo(f.eye)*fraction;
  f.aperture=stop;
}
export function voyage(f){
  const t=f.time;
  const w=f.whale=journey(t);
  f.clock=10.997875+.947*(t-OPEN);
  f.shadow=true;
  f.shadowAt.copy(w.position);f.shadowAt.x-=1.083;
  f.shadowWidth=25.51;
  f.near=.065;
  f.far=262;
  f.surface=WATERLINE.y;
  f.flow=mix(.646,1,ease(49.3,77.459,t));
  f.range=87;
  f.under=1;
  f.haze.set(.071,.0331,.0243);
  f.horizon.set(.0024,.023,.0514);
  f.deep.set(.000097,.000675,.002773);
  f.veil.set(.07,.412,.591);
  f.key.set(.492,1.597,2.139);
  f.ambient.set(.026,.094,.143);
  f.region=1.72;
  f.beams=1.133;
  f.exposure=.714;
  f.bloom=.306;
  f.threshold=.194;
  f.vignette=.432;
  f.saturation=1.049;
  f.contrast=1.053;
  f.grain=.016;
  f.distort=.019;
  f.wake={thread:.321,fleck:.294,width:.79,warm:.97,glass:.617};
  f.fringe=.000924;
  f.plankton={scale:1.037,light:1.947,size:1.372,warm:.149,focus:.753,drift:.871,shutter:.891,density:.943};
  return f;
}
export function firstStroke(f){
  voyage(f);
  const t=f.time;
  f.cut=OPEN;f.local=t-OPEN;f.shot='heart';
  putCamera(f,bow);
  const kick=gauss(t,49.253,.316);
  const breath=gauss(t,50.453,1.121);
  const hush=ease(51.33,54.69,t);
  f.at.y+=.087*kick;
  f.sun.set(-.787,.709,.518).normalize();
  f.reef={glow:1.267,flowers:.763,far:1,coral:.79,light:1.419};
  f.rift=V4(13.19,-3.17,.713-.431*hush,1.037);
  f.region=1.816;
  f.key.set(.636,2.237,3.104);
  f.haze.set(.061,.034,.026);
  f.veil.set(.039,.286,.458);
  f.ambient.set(.047,.183,.25);
  f.horizon.set(.006,.054,.093);
  f.beams=1.583+.073*breath-.217*hush;
  f.exposure=.711+.051*kick;
  f.bloom=.327+.123*kick;
  f.streak=.08+.041*kick;
  f.contrast=1.054+.021*breath;
  f.threshold=.183+.066*breath;
  f.optical=V4(0,0,.027,.23);
  f.school={compose:(g,school)=>twilight({...g,local:(g.time-OPEN)*.67+.83},school),light:1.4,glint:1.111};
  return f;
}
export function across(f){
  voyage(f);
  const t=f.time;
  f.cut=SWEEP;f.local=t-SWEEP;f.shot='passage';
  putCamera(f,panorama);
  f.companions=1.68;
  f.sun.set(-.49,.781,-.94).normalize();
  f.reef={glow:1.413,flowers:.638,far:1,coral:.727,light:1.137};
  f.rift=V4(29.53,10.141,.497,.61);
  f.key.set(.492,1.823,2.347);
  f.haze.set(.051,.033,.024);
  f.horizon.set(.00337,.0342,.0631);
  f.veil.set(.043,.294,.433);
  f.ambient.set(.03,.089,.123);
  f.wake={thread:.491,fleck:.373,width:.781,warm:1,glass:.72};
  f.deep.set(.000071,.000481,.00181);
  f.beams=1.361;
  f.region=1.673;
  f.exposure=.739;
  f.bloom=.289;
  f.threshold=.19;
  f.streak=.057;
  f.optical=V4(0,0,-.033,.132);
  return f;
}
