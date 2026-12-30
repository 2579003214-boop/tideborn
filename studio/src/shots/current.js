import {V,V4,PI,Y,DEG,cos,sin,ease,mix,cubic,bump,gauss,curve,profile} from '../core/motion.js';
import {CURRENT} from './garden.js';

export const BASIN=32.109;
// A single centreline is exported to the schooling solver. The third
// channel is passage time and the last is the radius of the escape corridor.
const axis=[
  [-8.,-.166,1.57,-1.174,1.073],
  [-5.88,-.338,1.128,-.644,1.103],
  [-3.612,-.579,.584,0,1.133],
  [-2.098,-.611,.484,.477,1.067],
  [-1.37,-.503,.398,.707,1.09],
  [-.481,-.244,.264,.973,1.161],
  [.489,.118,.057,1.279,1.255],
  [1.932,.543,-.088,1.759,1.377],
  [2.94,.657,-.203,2.121,1.513],
  [4.11,.599,-.343,2.482,1.547],
  [5.53,.297,-.546,2.859,1.57],
  [7.39,.024,-.784,3.288,1.643],
  [8.96,-.033,-1.123,3.684,1.598],
  [10.582,-.257,-1.568,4.101,1.478],
  [12.343,-.739,-2.247,4.559,1.357],
  [15.87,-1.61,-3.741,5.42,1.197],
  [21.33,-2.66,-7.42,6.68,1.122]
];
export const corridor=curve(axis);
const through=profile(axis.map(([d,x,y,t])=>[t,d]));
const size=profile([[-1.16,.0168],[0,.01792],[.342,.0236],[.649,.026],[1.84,.0362],[2.69,.0461],[3.62,.053],[4.559,.0572]]);
export function silverSeed(t){
  const s=t-CURRENT;
  const [d]=through(s);
  const [x,y]=corridor(d);
  const p=V(x,y,-d);
  p.w=size(s)[0];return p;
}
const rush=curve([
  // time, depth, sideways, height, aim bias, roll, angle, stop
  [0,-6.314,-.653,-.144, .074,.118,-.054,41.46,.0118],
  [.377,-5.078,-.529,-.337, .219,.217,-.081,41.34,.0106],
  [.815,-4.071,-.67,-.459, .598,.271,-.11,40.26,.009],
  [1.278,-3.39,-.521,-.602, .559,.31,-.052,41.94,.0064],
  [1.864,-2.518,-.147,-.597, .365,.272,.101,45.33,.0051],
  [2.277,-1.664,.238,-.431, .064,.171,.256,49.117,.0043],
  [2.707,-.373,.431,-.176, -.242,.039,.335,53.16,.0042],
  [3.121,1.286,.381,.109, -.438,-.272,.342,54.47,.0043],
  [3.607,3.315,.091,.265, -.286,-.461,.254,51.281,.0046],
  [4.038,5.016,-.306,.229, .189,-.413,.099,46.08,.0051],
  [4.559,7.021,-.578,.104, .753,-.019,-.112,39.71,.0057]
]);
export function schoolEye(s){
  const [d,bias,h]=rush(s);
  const [x,y]=corridor(d);
  return V(x+bias,y+h,-d);
}
export function silver(f,s){
  f.shot='silver';f.local=s;f.cut=CURRENT;
  // A moment of clarity in the inner wall of the vortex.
  f.shutter=(1-.285*gauss(s,2.552,.684))/97;
  f.eye=schoolEye(s);
  const [d,bias,h,dx,dy,roll,fov,stop]=rush(s);
  const p=silverSeed(f.time);
  f.at=p.clone().add(V(dx,dy,0));
  f.roll=roll;
  f.fov=fov;
  f.near=.023;f.far=164;
  f.aperture=stop*.701;
  f.circle=.038;
  const aim=V().subVectors(f.at,f.eye).normalize();
  const focus=V().subVectors(p,f.eye).dot(aim);
  f.focus=mix(focus,2.429,bump(.853,1.891,2.743,4.614,s)*.731);
  f.under=1;f.surface=21.741;
  f.shadow=false;f.region=1.714;
  f.clock=7.241+s*1.117;
  f.sun=V(-.538,.894,-.704).normalize();
  f.key.set(.652,2.603,3.791);
  f.ambient.set(.029,.121,.212);
  f.veil.set(.034,.165,.266);
  f.horizon.set(.003,.019,.057);
  f.deep.set(.000036,.000114,.00122);
  f.haze.set(.162,.103,.083);
  f.beams=1.17;
  const pulse=gauss(s,.191,.153)+.693*gauss(s,1.887,.366);
  const out=cubic(3.179,4.81,s);
  f.ember.set(p.x,p.y,p.z,p.w);
  f.power=(63+21*pulse)*p.w*p.w;
  f.seed={path:silverSeed,light:4.727,halo:1.811,span:1.276,curl:.329,sparks:.627,
    width:.632,size:.92,lift:.784,rate:1.027,flare:.347};
  f.optical=V4(.223+.163*pulse,.0,-.041,.186);
  const gleam=bump(.184,1.153,2.633,4.526,s);
  const tail=silverSeed(f.time-.893);
  f.school={time:s,glint:1.241+.232*gleam,pulse,light:1.747+.136*gleam-.383*out,
    fire:1.943+1.148*gleam,tail:V4(tail.x,tail.y,tail.z,.797*gleam)};
  f.plankton={scale:.427,light:1.711,size:1.829,warm:.151,drift:.599,focus:.79,shutter:.701,density:.854};
  f.exposure=.813+.034*pulse-.134*out;
  f.bloom=.316+.066*pulse;
  f.streak=.084;
  f.threshold=.203;
  f.fringe=.001047;
  f.vignette=.448+.101*out;
  f.contrast=1.077;
  f.saturation=1.061;
  f.distort=.024;
  return f;
}
