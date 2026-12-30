import {V,V4,curve,profile,sin,cos,mix,clamp,cubic,ease,bump,gauss} from '../core/motion.js';
import {eclipse,inlet,airClock} from './eclipse.js';
import {STILL} from './column.js';
import {flight,physicalTime,BREACH} from './flight.js';

export const SUNWARD=83.84,RETURN=91.891,SHORE=99.12;
const through=curve([
  // film s, eye x/y/z, target x/y/z, fov, bank, focus trim, stop
  [77.463,-14.783,1.726,13.35, .639,1.676,.46,20.237,.008,.417,.0061],
  [78.077,-14.191,1.842,13.296, .523,1.575,.394,19.66,.006,.359,.0053],
  [78.25,-14.035,1.941,13.269, .549,1.573,.364,19.793,.004,.386,.0049],
  [78.656,-13.779,2.336,13.277, .761,1.659,.271,20.887,.003,.423,.0041],
  [79.322,-13.236,3.689,13.718, 1.625,2.192,.164,24.971,.004,.264,.0035],
  [80.123,-11.928,6.093,14.646, 3.113,3.101,.146,30.576,.015,.322,.0031],
  [80.741,-10.509,8.026,15.218, 4.673,3.836,.234,34.465,.03,.313,.0029],
  [81.486,-8.267,10.224,15.828, 6.459,4.797,.337,37.873,.043,.612,.0026],
  [82.112,-6.291,12.011,16.173, 8.063,5.594,.385,39.344,.041,.822,.0023],
  [82.923,-3.248,13.948,16.972, 10.127,6.698,.273,40.249,.029,.936,.0021],
  [83.84,.291,15.214,18.258, 12.484,7.846,.157,40.107,.007,.873,.002]
]);
export function airborne(f){
  const t=f.time,tau=physicalTime(t);
  eclipse(f);
  const w=f.whale=flight(tau);
  const sweet=ease(79.246,85.32,t);
  w.chart=1.074+.246*sweet;
  w.open=.72+.196*sweet;
  w.lid=.47+.458*ease(78.621,81.389,t);
  w.lookX=-.011;w.lookY=.008;
  w.breath=.109+.169*sin(tau*1.344-.158);
  f.shadow=true;f.shadowWidth=30.586;
  f.shadowAt.copy(w.position);
  f.sea={...f.sea,...inlet(t),angle:1.264,radius:1871,center:.753,
    rough:.025,reflection:.741,fog:.79,foam:.73,
    deep:V(.003,.012,.026),crest:V(.028,.092,.104)
  };
  const strip=ease(.414,1.791,tau);
  f.breach={time:tau,wave:1,froth:.94,size:.935,layers:.623-.167*strip,
    spray:.731-.209*strip,light:.982,blend:.917-.176*strip,
    bow:.786,mist:.839-.391*strip,drops:.921-.449*strip};
  f.coast={outer:true,surf:0,fog:1.296,light:1.121,sky:1.28,glow:.69};
  f.haar=V4(.417,.871,.79,.533);
  f.haze.set(.00163,.0021,.0027);
  f.ambient.set(.14,.182,.293);
  f.key.set(2.39,1.41,.859);
  f.veil.set(.163,.189,.323);
  f.horizon.set(.339,.364,.436);
  f.deep.set(.006,.017,.061);
  f.air.solar.set(1,.647,.239);
  f.air.base.set(.009,.025,.067);
  f.air.top.set(.106,.226,.33);
  f.air.aureole.set(.47,.172,.046);
  f.air.key.set(.921,.437,.228);
  f.air.horizon.set(.037,.118,.193);
  f.air.cirrus.set(.183,.531,0,.67);
  w.pattern*=.732;
  w.chart*=.846;
  f.sunSize=.106;
  f.contrast=1.131;
  f.exposure=.489;
  f.grain=.014;f.distort=.017;
  f.streak=.057;f.bloom=.21;
  f.threshold=.42;
  f.vignette=.379;
  f.fringe=.000956;
  return f;
}
export function breach(f){
  airborne(f);
  const s=f.time;
  f.cut=STILL;f.local=s-STILL;f.shot='breach';
  const [x,y,z,a,b,c,fov,roll,focus,stop]=through(s);
  const before=through(s-.016),after=through(s+.016);
  f.breach.pursuit=V(after[3]-before[3],after[4]-before[4],after[5]-before[5])
    .multiplyScalar(1/(physicalTime(s+.016)-physicalTime(s-.016)));
  f.eye=V(x,y,z);f.at=V(a,b,c);
  f.fov=fov;f.roll=roll;
  f.near=.067;
  f.focus=f.eye.distanceTo(f.at)-focus;
  f.aperture=stop;
  // Hold the bright sheet at the backlit edge. As the head clears the
  // crest, let the finer veil fall away first, then the heavier spray.
  // The gold along the pleats becomes visible through the thinning water.
  const reveal=bump(78.619,81.271,82.347,84.59,s);
  const lift=bump(79.024,81.648,82.882,84.663,s);
  f.breach.mist*=1.-.613*reveal;
  f.breach.drops*=1.-.355*reveal;
  f.breach.layers*=1.-.102*reveal;
  f.breach.blend*=1.-.087*reveal;
  f.breach.shell=1.-.092*reveal;
  f.whale.chart*=1.+.193*lift;
  f.whale.pattern*=1.+.307*lift;
  f.whale.flame+=.351*lift;
  return f;
}
