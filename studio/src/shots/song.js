import {V,V4,X,Y,Z,PI,DEG,cos,sin,mix,clamp,cubic,ease,gauss,profile,curve,bump} from '../core/motion.js';
import {backJoint} from '../creatures/skeleton.js';
import {Uat} from '../creatures/anatomy.js';

const rail=curve([
  // eye in bind space / sightline on the body / vertical angle / roll
  [-.31, 2.91,.354,3.12, 1.572,.079,1.69, 25.91, -.021],
  [0.0, 2.76,.469,3.01, 1.291,.096,1.616, 24.86,-.043],
  [.492,2.34,.713,2.73, .842,.283,1.51, 22.68,-.009],
  [1.12,1.91,1.10,2.67, .378,.584,1.371, 22.71,.062],
  [1.76,1.65,1.43,3.03,-.644,.701,1.297, 24.35,.141],
  [2.48,.712,1.65,3.42,-2.127,.629,1.154,25.03,.226],
  [3.27,-1.05,1.88,3.69,-4.336,.61,.732,25.64,.193],
  [3.965,-3.41,2.276,4.24,-6.59,.37,.44,27.6,.094],
  [4.75,-5.56,3.835,6.034,-8.359,.081,.137,32.86,-.062],
  [5.2,-6.21,4.67,6.81,-8.76,.086,.0,34.04,-.099]
]);
const wave=profile([
  [0,.032],[.492,.059],[1.12,.096],[1.76,.157],[2.48,.254],
  [3.27,.399],[3.965,.534],[4.75,.706],[5.44,.93]
]);

export function atlasShot(f,s) {
  f.shot='atlas';f.cut=44.36;f.local=s;
  const k=s/4.75;
  const fire=wave(s)[0];
  const momentum=ease(.34,5.,s);
  const flash=gauss(s,4.53,.262);
  const flare=gauss(s,1.54,1.057);
  f.clock=6.103+s*(.812+.046*s);
  f.whale={
    phase:3.974+.532*s+.084*s*s,drive:.169+.712*momentum,turn:.076+.109*sin(1.22*s),
    pitch:.043+.055*momentum,yaw:.107-.093*momentum,roll:-.127+.137*momentum,
    head:.03*momentum,breath:-.17+.36*sin(s*1.21),sweep:.24-.162*momentum,
    spread:-.25+.18*momentum,reach:.16*momentum,bank:.08+.16*momentum,lid:.964,
    lookX:-.016,lookY:.012,open:.903,awake:1,front:fire,gold:.975,
    pattern:.153+.321*cubic(.0,1.33,s)+.128*k,
    fever:.32+.41*cubic(.0,.57,s)+.439*flare+.526*flash+.235*k,
    flame:.049+.117*flash,chart:.704+.63*flare+.917*k+.227*cubic(.13,.72,s),
    position:V(.41*s+.117*s*s,.145*s+.153*s*s,.073*s)
  };
  f.surface=27;
  f.key.set(.513,1.42,1.99);
  f.ambient.set(.042,.126,.181);
  f.veil.set(.062,.257,.353);
  f.horizon.set(.004,.023,.041);
  f.haze.set(.054,.026,.019);
  f.sun.set(-.663,.584,-.451);
  f.beams=.48+.34*k;
  f.exposure=.727+.018*flash;
  f.near=.019;
  f.threshold=.212;
  f.bloom=.238+.039*flare+.127*flash;
  f.streak=.054+.044*flash;
  f.grain=.015;
  f.aperture=.0145-.0083*cubic(1.51,4.67,s);
  f.circle=.018;
  f.plankton={scale:.38,density:.63,light:1.26,size:1.37,focus:.7,warm:.24,weight:1.-momentum,
    second:{scale:.64,density:.63,light:1.26,size:1.37,focus:.7,warm:.24,weight:momentum}};
  f.track=(f,film)=>{
    const w=film.whale;
    const [ex,ey,ez,ax,ay,az,angle,roll]=rail(s);
    const eye=V(ex,ey,ez),at=V(ax,ay,az);
    const j=backJoint(Uat(ax));
    // Let the flukes lead the camera slightly as the orbit widens.
    const follow=w.point(at,j);
    const wide=at.clone().applyMatrix4(w.group.matrixWorld);
    const delta=follow.clone().sub(wide);
    f.eye=eye.applyMatrix4(w.group.matrixWorld).addScaledVector(delta,.431-.23*k);
    f.at=wide.addScaledVector(delta,.877-.19*k);
    f.fov=angle;
    f.roll=roll;
    f.up.lerp(w.normal(Y,j),.476);
    f.focus=f.eye.distanceTo(f.at)*(.987+.035*k-.082*gauss(s,3.65,.39));
    f.shadowAt.copy(f.whale.position);
  };
  return f;
}
