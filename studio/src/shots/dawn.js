import {V,V4,X,Y,Z,PI,DEG,cos,sin,mix,clamp,cubic,ease,gauss,profile,curve,bump} from '../core/motion.js';

export function azimuth(yaw,pitch){
  return V(sin(yaw)*cos(pitch),sin(pitch),-cos(yaw)*cos(pitch));
}
const gradient=(a,b,t)=>V(...a).lerp(V(...b),t);
export function openSky(f,sunlight){
  f.under=0;f.beams=0;f.caustics=false;f.shadow=false;
  f.dawn=sunlight;
  const d=f.dawn;
  const noon=cubic(.53,1,d),phase=cubic(0,.776,d);
  const v=(a,b)=>gradient(a,b,d);
  f.air={
    cloud:V4(1.218,.237,2.41,.708-.117*d),bearing:.12,
    wind:V4(.818,.041,.763,1.707),
    scale:V4(-.064,.236,.015,6700),
    cirrus:V4(.217+.036*noon,.616+.012*noon,.714*(1.-phase),1.),
    luminous:V4(mix(2.758,5.67,d),.607*(1.-cubic(.12,.89,d)),1.-.172*noon,0.),
    eclipse:V4(.143-.129*phase,.242-.234*phase+2.252*noon,1.067-.113*phase,mix(.251,1.173,d)),
    solar:v([1.,.832,.597],[1.,.762,.374]),
    key:v([.131,.241,.343],[1.32,.414,.172]),
    base:v([.00077,.0027,.008],[.016,.022,.064]),
    top:v([.006,.033,.056],[.135,.164,.337]),
    aureole:v([.029,.094,.142],[.557,.165,.083]),
    horizon:v([.021,.069,.121],[.76,.362,.18]),
  };
  f.sun=azimuth(.148,.231);
  f.sunSize=.081;
  f.key=v([.201,.37,.51],[3.07,1.83,.877]);
  f.ambient=v([.026,.064,.111],[.37,.306,.415]);
  f.deep=v([.00051,.00098,.0027],[.017,.053,.172]);
  f.horizon=v([.028,.113,.149],[1.34,.626,.284]);
  f.veil=v([.003,.012,.031],[.257,.261,.377]);
  f.haze=v([.00241,.00176,.00139],[.00187,.00261,.00327]);
  f.exposure=.811-.297*d;
  f.bloom=.145+.051*(1.-d);
  f.streak=.061;
  f.threshold=.376;
  f.scatter=.784;
  f.fringe=.0008;
  f.grain=.013;
  f.distort=.013;
  f.vignette=.352;
  f.contrast=1.053+.019*d;
  f.saturation=1.171-.113*d;
  f.aperture=0;
  f.near=.057;
  f.far=2250;
  f.surface=0;
  f.roll=0;
  f.flow=0;
  f.fov=33.6;
  f.sea={
    strength:v([.548,.467,.423],[.443,.367,.281]),
    chop:V(1.21,1.15,1.02),large:.193,
    deep:v([.00043,.0036,.0081],[.0164,.041,.071]),
    crest:v([.016,.078,.111],[.121,.189,.206]),
    rough:.024,foam:.561,reflection:1.13-.462*noon,fog:.702
  };
  return f;
}
const nightTrack=curve([
  // seconds, camera centre, bearing, pitch, gate, roll
  [-2,-3.51,1.15,25.6,.021,.074,37.84,-.023],
  [0,-1.71,1.29,18.5,.048,.082,36.58,-.013],
  [1.75,.74,1.82,12.41,.072,.087,35.02,-.006],
  [3.36,3.85,2.52,5.77,.095,.088,33.65,.006],
  [4.53,5.84,2.91,.71,.112,.084,32.21,.012],
  [5.35,6.62,2.89,-3.29,.124,.079,31.42,.013],
  [5.94,6.98,2.48,-6.85,.129,.059,30.51,.008],
  [6.54,7.09,2.13,-10.91,.129,.019,28.93,-.006]
]);
const fall=curve([
  [-2,.124,.157,135.,.21],[1.38,.122,.157,127,.209],
  [1.87,.124,.155,124,.242],[2.43,.128,.151,116,.258],
  [3.36,.138,.123,92,.242],[4.06,.132,.098,70,.228],
  [4.925,.117,.071,47,.196],[5.4,.118,.054,34,.181],
  [5.925,.114,.03,22.8,.149],[6.28,.108,.009,15.6,.13],
  [6.54,.101,-.021,10.62,.115]
]);
export function fallingStar(s){
  const [x,y,z]=nightTrack(s);
  const [a,b,d,r]=fall(s);
  const p=V(x,y,z).addScaledVector(azimuth(a,b),d);
  p.w=r;
  return p;
}
function openNight(f,s){
  const [x,y,z,az,alt,fov,roll]=nightTrack(s);
  f.eye=V(x,y,z);
  f.at=f.eye.clone().addScaledVector(azimuth(az,alt),141.);
  f.roll=roll;f.fov=fov;
  const lamp=fallingStar(s);
  const kindle=cubic(1.435,1.939,s);
  const glimmer=gauss(s,1.98,.151);
  const body=cubic(2.01,2.81,s);
  f.ember.set(lamp.x,lamp.y,lamp.z,lamp.w);
  f.seed={
    alpha:kindle,light:3.24+3.18*glimmer,halo:3.77+4.16*glimmer,flare:1.02+12.14*glimmer,
    width:.698,curl:1.14,sparks:.771,span:1.286,tail:body,lift:.617,shell:.662,
    path:fallingStar,rate:.64,size:1.12
  };
  f.optical=V4(.998*glimmer+.075*kindle+.228*gauss(s,6.497,.103),0,.037+.017*sin(.64*s),.39);
  f.power=1.83*kindle;
  f.streak+=.049*glimmer;
  f.bloom+=.056*glimmer;
  f.exposure+=.05*glimmer;
  f.focus=mix(86.,f.eye.distanceTo(lamp),cubic(4.44,6.46,s));
  f.aperture=.0047*cubic(5.41,6.54,s);
  f.fade=.02+.98*cubic(-.023,1.067,s);
}
export function nightShot(f,s,day=0){
  openSky(f,day);
  f.clock=s+2.7;
  f.shot=day===0?'nocturne':'daybreak';f.cut=f.time-s;f.local=s;
  f.eye=V(1.37*s,2.46+.179*sin(.57*s),12.5-2.637*s);
  f.at=f.eye.clone().addScaledVector(azimuth(.071+.006*s,.078),141.);
  f.fov=35.66-.642*s;
  f.roll=.009*sin(.41*s-.36);
  f.focus=103;
  f.shadow=true;
  f.shadowAt=V(18.,13.,-96.);
  f.shadowWidth=229;
  f.coast={surf:.652,fog:1.279-.411*day,light:2.373-.968*day,sky:1.178+.248*day,glow:.81};
  f.haar=V4(.9,1.,1.,1.);
  f.terns={day:day>.86,scale:day>.86?1.451:1.38};
  if(day>=.99){
    f.sun=azimuth(.136,.106+s*.0035);
    f.sunSize=.064;
    f.eye=V(-3.8+1.59*s,6.3-.312*s+.171*sin(s*.746),25.57-2.57*s);
    f.at=f.eye.clone().addScaledVector(azimuth(.084+.009*s,.051+.012*cos(.47*s)),138.);
    f.fov=34.1-.461*s;
    f.optical=V4(0,.277,-.018,.937);
  }else openNight(f,s);
  return f;
}
