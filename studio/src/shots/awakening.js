import {V,V4,X,Y,Z,PI,DEG,cos,sin,mix,clamp,cubic,ease,gauss,profile,curve,bump} from '../core/motion.js';
import {socket} from '../creatures/landmarks.js';

const irisCam=curve([
  // relative to the centre of the cornea. eye, aim, focal length in degrees, roll
  [-6.08, 4.24,-6.81,27.92, -1.387,.013,-.71, 36.25,-.091],
  [-5.511,3.53,-5.90,23.632,-1.58,-.30,-.67, 34.41,-.067],
  [-4.878,2.38,-4.92,19.62,-1.83,-.416,-.982,33.33,-.014],
  [-4.33,1.45,-3.84,17.1, -1.92,-.332,-1.2, 32.36,.014],
  [-3.32,.13,-1.17,14.82, -1.49,-.213,-.44, 29.34,.049],
  [-2.74,.093,.06,12.6, -.87,.03,-.163,28.55,.066],
  [-2.14,.523,.671,9.523, -.533,.29,.373,28.68,.106],
  [-1.51,1.141,.631,6.423,.147,.264,.26,28.47,.15],
  [-.976,1.382,.476,4.183,.245,.124,.091,27.51,.187],
  [-.49,.979,.316,2.419,.149,.071,.049,26.2,.187],
  [-.142,.669,.182,1.571,.085,.032,.027,25.93,.164],
  [0,    .621,.161,1.471,  .077,.022,.020, 26.0, .159],
  [1.13, .451,.126,1.235,  .049,.012,.027, 26.6, .143],
  [2.18, .297,.079,.961,   .024,.002,.025, 28.6, .113],
  [2.94, .205,.054,.836,   .009,.003,.016, 28.0, .095],
  [3.58, .155,.034,.743,   .002,.001,.010, 27.8, .073],
  [4.17, .110,.019,.661,   .000,.002,.004, 27.2, .050],
  [5.28, .058,-.004,.523, -.008,.006,.001, 26.7, .012],
  [6.09, .018,-.017,.439, -.012,.008,.004, 25.6,-.016],
  [6.74,-.012,-.026,.373, -.014,.011,.003, 24.3,-.045]
]);
const littleSwimmer=curve([
  [-7.5,7.71,-7.76,36.61,.0426],
  [-6.15,3.924,-6.014,23.84,.043],
  [-5.804,2.984,-5.366,21.56,.0417],
  [-5.511,2.114,-4.931,19.442,.0401],
  [-5.221,1.236,-4.537,17.183,.041],
  [-4.87,.087,-3.961,14.421,.042],
  [-4.33,-.641,-2.414,10.746,.052],
  [-3.87,-.218,-1.164,8.314,.059],
  [-3.32,.74,.44,5.442,.062],
  [-2.74,1.269,.881,2.883,.059],
  [-2.17,1.313,.536,1.473,.046],
  [-1.54,.887,.265,.568,.03],
  [-1.12,.642,.123,.363,.023],
  [-.67, .483,.026,.281,.016],[0,.364,-.097,.231,.016],
  [.72,.217,-.079,.166,.0155],[1.23,.166,-.011,.134,.0141],
  [1.87,.121,.033,.097,.0124],[2.35,.072,.032,.078,.0117],
  [2.769,.038,.017,.052,.0103],[3.09,.021,.005,.021,.0087],
  [3.267,.012,.004,.002,.0062],[3.49,.004,.002,-.022,.004],
  [4.25,-.029,.005,-.087,.003]
]);
const liftLid=profile([
  [0,0],[.9,0],[1.146,.003],[1.25,.037],[1.45,.011],[1.69,.018],
  [1.986,.155],[2.43,.432],[2.81,.579],[3.14,.666],[3.31,.723],
  [3.514,.865],[3.89,.977],[4.251,.946],[4.99,.979],[5.39,.968],
  [5.52,.914],[5.68,.946],[6.74,.968]
]);
const look=profile([
  [0,.008,-.003],[1.88,.017,-.005],[2.64,.023,.004],[3.02,.019,.006],
  [3.39,.009,.0025],[3.62,.001,.000],[4.753,-.0025,.0005],
  [4.897,-.008,.004],[5.89,-.009,.005],[6.14,-.014,.011],[6.74,-.016,.012]
]);

export function eyeShot(f,s){
  const t=f.time;
  f.shot='iris';f.cut=37.62;f.local=s;
  const tremor=gauss(s,3.444,.124);
  const contraction=ease(3.41,4.34,s);
  const ignition=ease(3.036,4.721,s);
  const gold=ease(2.86,4.2,s);
  const [lookX,lookY]=look(s);
  const a=liftLid(s)[0];
  f.clock=1.641+s*.662;
  f.whale={
    phase:1.68+s*.341,drive:.046+.123*ignition,turn:.076,bank:.08,
    pitch:-.022+.065*ease(3.1,6.88,s),yaw:.107,roll:-.16+.033*ignition,
    breath:.266*sin(.62*s+.06),sweep:.24,spread:-.25,
    awake:-.146+.42*ignition,open:clamp(.031+.97*contraction-.099*ease(4.53,6.45,s)),
    lid:a,lookX,lookY,curiosity:.31+.28*gold,glint:.44+1.71*tremor-.44*cubic(3.41,3.94,s),
    gold:.98,fever:.127*ignition,front:-.077+.109*ignition,chart:.5,
    pattern:.107+.512*ignition,flame:.068*tremor,touch:s-3.255
  };
  f.near=.009;
  f.far=110;
  f.shadow=false;
  f.surface=27;
  f.key.set(.508,1.405,2.12);
  f.ambient.set(.038,.128,.196);
  f.horizon.set(.006,.025,.053);
  f.veil.set(.09,.262,.488);
  f.sun.set(.13,.79,-.54);
  f.beams=.24;
  f.exposure=.671+.083*contraction+.106*tremor;
  f.bloom=.221+.266*tremor+.087*gauss(s,4.01,.59);
  f.threshold=.221;
  f.streak=.036+.088*tremor;
  f.grain=.014;
  f.vignette=.488-.16*ignition;
  f.fringe=.00113;
  f.aperture=.026-.006*cubic(1.61,3.18,s)+.013*ignition;
  f.circle=.025;
  f.plankton={scale:.069,light:1.45,size:1.07,density:.46,warm:.29,focus:.79,drift:.24,shutter:.29};
  const light=cubic(3.58,3.203,s);
  const tail=cubic(4.37,3.13,s);
  f.power=.0093*light*mix(1,.114,cubic(.58,2.96,s))*(1.+4.11*tremor);
  f.seed={
    alpha:light,r:.0115,span:1.63,tail,width:.61,curl:.18,sparks:.531,size:.71,lift:.22,rate:.837,
    light:2.41+1.95*tremor,halo:1.39+.82*gold,flare:.286+.62*tremor,shell:.91
  };
  f.track=(f,film)=>{
    const {at,c,x,y,z}=socket(film.whale);
    const [ex,ey,ez,ax,ay,az,fov,roll]=irisCam(s);
    const path=(t,age=0)=>{
      const [x,y,z,r]=littleSwimmer(t-37.62);
      let p=at(x,y,z);
      p.w=r;return p;
    };
    if(f.seed)f.seed.path=path;
    const p=path(t);
    f.ember.set(p.x,p.y,p.z,p.w);
    f.eye=at(ex,ey,ez);
    f.at=at(ax,ay,az);
    f.up.copy(y);
    f.roll=roll;
    f.fov=fov;
    const d=f.at.clone().sub(f.eye).normalize();
    const drop=p.clone().sub(f.eye).dot(d);
    const eye=at(lookX,lookY,-.007).sub(f.eye).dot(d);
    const pull=cubic(2.93,.86,s)*(1.-.711*bump(-5.93,-4.72,-2.49,-.568,s));
    f.focus=mix(eye,drop,.87*pull);
  };
  return f;
}
