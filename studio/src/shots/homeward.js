import {V,V4,Y,PI,TAU,DEG,sin,cos,tan,clamp,mix,cubic,ease,bump,gauss,curve,scalar,profile} from '../core/motion.js';
import {birdOrientation} from '../creatures/tern.js';
import {wingTip} from '../creatures/coastbird/armature.js';
import {nightShot,azimuth} from './dawn.js';
import {frameSun} from './sunward.js';
import {waterBead,finalSea,TOUCHDOWN} from './residue.js';

export const HOMECOMING=99.12,CLOSE=102.49,TOUCH=104.313,PEARL=105.73,QUIET=107.2688;

// A single passage. Keep the velocity through the edit, give the last
// downstroke much more time to breathe, then drift down with the bead.
const flightLine=curve([
 // project time, east, height, north
 [98.32,44.6,19.64,-22.014],
 [99.12,35.71,17.51,-15.717],
 [99.97,25.17,14.03,-8.23],
 [100.821,14.41,10.518,-.633],
 [101.32,8.286,7.518,3.692],
 [101.859,2.829,4.06,7.663],
 [102.235,.208,1.968,9.731],
 [102.49,-.976,1.129,10.695],
 [102.737,-1.826,.812,11.263],
 [103.232,-3.079,.614,11.903],
 [103.873,-4.084,.515,12.247],
 [104.313,-4.588,.493,12.381],
 [104.933,-5.138,.507,12.497],
 [105.73,-5.669,.562,12.587],
 [106.625,-6.295,.665,12.666],
 [107.74,-7.238,.839,12.747]
]);
const control=curve([
  // t, bank, incidence, swept trim, effort, nod, glance, tail fan
  [99.12,-.212,-.193,.173,.413,-.066,.022,.03],
  [99.971,.098,-.215,.117,.431,-.084,.04,.061],
  [100.624,-.204,-.244,.074,.332,-.093,.07,.052],
  [101.16,-.489,-.318,.076,.117,-.079,.082,.032],
  [101.74,-.332,-.412,.042,.053,-.04,.024,.067],
  [102.16,-.184,-.35,.036,.07,.091,.074,.097],
  [102.49,-.074,-.207,.018,.281,.086,.082,.127],
  [102.969,-.237,-.053,.023,.423,.013,.124,.093],
  [103.487,-.401,.08,.063,.361,-.118,.147,.052],
  [103.884,-.467,.093,.079,.238,-.179,.132,.033],
  [104.313,-.502,.087,.098,.168,-.228,.109,.024],
  [104.861,-.49,.094,.078,.127,-.259,.107,.026],
  [105.73,-.427,.11,.034,.092,-.19,.091,.041],
  [106.777,-.283,.153,.073,.189,-.104,.071,.061],
  [107.74,-.164,.182,.091,.287,-.064,.032,.068]
]);
const beat=scalar([
  [98.84,-73.61],[99.12,-66.338],[100.25,-40.216],[101.32,-16.128],
  [101.864,-6.682],[102.49,-.771],[102.931,1.489],[103.625,3.753],
  [104.313,5.047],[105.73,6.343],[107.74,9.691]
]);
const graze=profile([
  [103.229,.637],[103.61,.352],[103.949,.088],
  [104.143,.0113],[104.313,-.0087],[104.51,.0051],
  [104.783,.048],[105.206,.121],[105.73,.225],[106.33,.41],[106.88,.661]
]);
export function ternFlight(t){
  const position=V(...flightLine(t));
  const [bank,pitch,trim,stroke,nod,glance,fan]=control(t);
  const dir=V(...flightLine(t+.006)).sub(V(...flightLine(t-.006)));
  dir.y=0;
  const phase=beat(t);
  const descend=ease(101.4,103.05,t);
  const bob=.026*stroke*sin(phase-2.87);
  position.y+=bob;
  const rotation=birdOrientation(dir,bank,pitch-.044*stroke*cos(phase-.82));
  const w={position,rotation,phase,bank,trim,stroke,fan,nod,glance,size:1.159,
    left:0,right:.138*descend,turn:.074*descend,lag:.143*descend,
    cant:.083*sin(.522*t+.347)-.147*descend,reach:.086*descend-.15*(1.-descend),
    tail:mix(.044,.116,descend)+.071*gauss(t,102.53,.43),
    gold:.976+.88*descend+1.286*gauss(t,104.63,.531),
    light:.353+.367*descend,lid:1.-.994*bump(103.061,103.11,103.14,103.252,t)};
  // Inverse-kinematic target measured at the tip of the longest flight.
  // Change the humeral angle, never lengthen or flatten a feather.
  const blend=bump(103.211,103.883,106.11,106.849,t);
  if(blend>0.){
    const y=graze(t)[0];
    for(let i=0;i<4;i++){
      const p=wingTip(w);
      const k=Math.max(.304,Math.hypot(p.x-position.x,p.z-position.z));
      w.left=clamp(w.left+(y-p.y)/(.883*k),-.614,.558);
    }
    w.left*=blend;
  }
  return w;
}
const crane=curve([
  // East, height, north, pan, tilt, roll, field
  [100.337,-1.861,6.037,22.429,.095,.061,.001,33.53],
  [100.87,-1.019,5.702,21.04,.114,.061,.003,33.22],
  [101.32,-.395,4.579,19.849,.154,.059,.007,32.511],
  [101.824,-.038,2.81,18.477,.131,.041,.016,31.181],
  [102.226,-.19,1.592,16.385,.052,.022,.006,30.386],
  [102.49,-.559,1.092,14.655,-.077,.006,-.006,30.428],
  [102.91,-1.099,.728,13.479,-.138,.024,-.011,30.672]
]);
function reunion(f,w){
  const t=f.time;
  const follow=ease(100.379,100.904,t);
  if(follow>0.){
    const [x,y,z,pan,tilt,roll,lens]=crane(t);
    f.eye.lerp(V(x,y,z),follow);
    const dir=azimuth(pan,tilt);
    const old=azimuth(.084+.009*f.local,.051+.012*cos(.47*f.local));
    f.at=f.eye.clone().addScaledVector(old.lerp(dir,follow),122.);
    f.fov=mix(f.fov,lens,follow);
    f.roll=mix(f.roll,roll,follow);
  }
  const dist=f.eye.distanceTo(w.position);
  f.focus=mix(f.focus,dist,ease(100.58,102.091,t));
  f.aperture=.007*ease(101.247,102.532,t);
  return f;
}

const skim=curve([
  // t, distance, vertical field, bank, framed point, sun position, follow wing
  [102.49,2.19,29.189,-.037,.464,.473,.539,.328,.01],
  [102.971,1.891,28.617,-.056,.489,.449,.451,.337,.023],
  [103.445,1.73,27.741,-.043,.504,.447,.381,.255,.145],
  [103.917,1.38,25.051,-.017,.511,.508,.36,.131,.471],
  [104.313,.932,23.411,.018,.538,.624,.409,-.221,.84],
  [104.75,.609,22.632,.041,.536,.635,.501,-.387,.961],
  [105.29,.398,22.461,.042,.509,.562,.611,-.249,.989],
  [105.73,.287,21.891,.034,.478,.513,.722,.113,.999],
  [106.03,.258,21.314,.031,.411,.452,.781,.286,1.]
]);
const margin=scalar([
  [103.12,.284],[103.31,.437],[103.445,.578],[103.625,.661],[103.83,.69],
  [104.066,.653],[104.313,.577],[104.597,.545],[104.921,.519],
  [105.276,.464],[105.73,.36],[106.03,.305]
]);
function reaching(f,w){
  const t=f.time;
  f.shot='flightline';f.cut=CLOSE;f.local=t-CLOSE;
  const tip=wingTip(w);
  const [depth,fov,roll,x,y,sx,sy,progress]=skim(t);
  const centre=w.position.clone().lerp(tip,progress);
  frameSun(f,centre,depth,fov,roll,x,y,sx,sy);
  const dir=f.at.clone().sub(f.eye).normalize();
  const up=V().crossVectors(dir,Y).normalize().applyAxisAngle(dir,-roll).cross(dir);
  const shaft=tip.clone().sub(f.eye);
  const focal=shaft.dot(dir);
  const correction=shaft.dot(up)-( .5-margin(t))*2.*tan(.5*fov*DEG)*focal;
  const shift=correction*ease(103.12,103.739,t);
  f.eye.addScaledVector(up,shift);f.at.addScaledVector(up,shift);
  f.near=.0085;
  f.focus=mix(w.position.clone().sub(f.eye).dot(dir)-.115,focal,ease(103.657,104.25,t));
  f.aperture=.0096+.0074*ease(102.839,104.491,t);
  f.circle=.024;
  f.shadowAt=w.position;f.shadowWidth=2.257;
  f.optical=V4(0,.217,-.054,.557);
  f.air.focus=true;
  f.terns=null;
  f.sea.center=.0317;
  f.sea.large=.073;
  f.sea.strength.multiplyScalar(.683);
  f.sea.pool=V4(tip.x,tip.z,.607,3.154);
  f.sea.rough=.0141;
  if(t>=104.17&&t<105.247){
    const origin=V(-4.300084996,0,12.98266422);
    f.quill={origin,dir:V(-.976411492,0,.215918037),age:(t-TOUCH)*3.8};
    f.probe=tip.clone();f.probe.y=Math.max(.06,f.probe.y);
  }
  waterBead(f,tip,ternFlight);
  if(t>=PEARL){
    f.shot='memory';f.cut=PEARL;f.local=t-PEARL;
    if(t>106.462)f.herald=null;
  }
  return f;
}
export function homeward(f){
  const t=f.time;
  nightShot(f,t-HOMECOMING,1);
  if(t>=TOUCHDOWN)return finalSea(f,ternFlight);
  const w=f.herald=ternFlight(t);
  if(t<CLOSE)return reunion(f,w);
  return reaching(f,w);
}
