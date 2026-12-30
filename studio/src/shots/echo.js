import {V,V4,cos,sin,DEG,mix,cubic,ease,bump,gauss,profile} from '../core/motion.js';
import {eyeShot} from './awakening.js';
import {BASIN} from './current.js';
import {twilight} from '../creatures/migration.js';

export const IRIS=37.62;
const seaLight=profile([
  // focus, circle, scatter, shaft strength, seed power, drift, seed count
  [-5.511,.0087,.026, .39,1.127,.063,.84, .745],
  [-4.71, .0041,.021, .79,1.253,.114,1.031,.823],
  [-3.388,.0025,.018,1.14,1.394,.171,.917,.849],
  [-2.63, .0029,.018,1.04,1.227,.147,.693,.714],
  [-2.08, .0042,.021, .84, .883,.102,.513,.643],
  [-1.56, .0069,.021, .69, .586,.049,.367,.541],
  [-1.,  .0122,.022, .27, .456,.0239,.233,.474],
  [-.51, .0188,.025, .05, .304,.0112,.136,.437],
  [-.09, .0253,.025, .0, .246,.0094,.073,.455],
  [0,    .026,.025, .0, .24,.0093,.069,.46]
]);
export function ravine(f,s){
  const t=f.time-IRIS;
  eyeShot(f,t);
  f.shot='sanctuary';f.local=s;f.cut=BASIN;
  const [stop,limit,ray,shaft,power,scale,density]=seaLight(t);
  const surge=bump(-5.712,-4.134,-2.829,-.433,t);
  const deep=ease(-.23,-2.31,t);
  const drop=ease(-.31,-5.614,t);
  const flash=gauss(t,-1.95,.287);
  const approach=1.-cubic(.31,1.829,s);
  f.shadowWeight=1.-ease(-.443,-.052,t);
  f.shadow=f.shadowWeight>0;
  f.shadowAt.set(.11,.0,2.41);
  f.shadowWidth=32.8;
  f.near=mix(.009,.142,deep);
  f.far=137;
  f.aperture=stop;f.circle=limit;
  f.haze.lerp(V(.11,.049,.0321),deep);
  f.key.lerp(V(.421,1.611,2.341),deep);
  f.ambient.lerp(V(.018,.068,.117),deep);
  f.veil.lerp(V(.039,.317,.489),deep);
  f.horizon.lerp(V(.007,.069,.126),deep);
  f.deep.lerp(V(.000163,.00121,.0069),deep);
  f.sun.lerp(V(-.417,.858,-.646),deep);
  f.beams=shaft;
  f.region=1.+.787*deep;
  f.reef={glow:2.818+.428*surge,flowers:1,far:1,coral:1,light:1.657};
  f.school={compose:twilight,glint:1.256,light:1.823,fire:2.143};
  f.rift=V4(-1.96,-2.43,ray,.21);
  f.exposure+=.046*surge-.066*drop;
  f.vignette-=.071*surge;
  f.threshold-=.021*deep;
  f.bloom+=.126*surge;
  f.streak+=.049*drop;
  f.contrast+=.053*deep;
  f.power=power;
  f.optical=V4(.142*drop+.129*flash,0,-.018,.16*deep);
  Object.assign(f.seed,{light:2.41+2.119*deep+.611*flash,halo:1.39+.264*deep,
    span:1.63-.601*deep-.42*approach,width:.61+.117*drop,curl:.18+.094*deep,sparks:.531+.217*deep-.163*approach,
    size:.71+.114*deep,lift:.22+.38*deep,flare:.286+.217*drop,shell:.91});
  // Dissolve among fixed physical volumes. Resizing the whole field as we
  // approach the eye makes particles appear to rush toward the origin.
  const near=ease(.292,.069,scale);
  const wide=ease(.292,.898,scale);
  Object.assign(f.plankton,{scale:wide>0?.927:.069,density:wide>0?.837:.46,
    light:1.45+.826*surge,size:1.07+.411*deep,warm:.29-.196*deep,focus:.79,
    drift:wide>0?.587:.24,shutter:.29+.306*deep,weight:near+wide});
  f.plankton.second={scale:.292,density:.681,light:1.611,size:1.37,warm:.211,
    focus:.81,drift:.337,shutter:.483,weight:1.-near-wide};
  return f;
}
