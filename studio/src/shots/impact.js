import {V,V4,Y,PI,TAU,DEG,cos,sin,mix,clamp,cubic,ease,curve,profile,scalar,bump,gauss} from '../core/motion.js';
import {azimuth} from './dawn.js';
import {lip,spray} from '../sea/instability.js';
import {CONTACT,POOL,DROP,IMPACT,RADIUS,macroSea,dropPath} from './dewdrop.js';

export const DIVE=18.35;
const touch=3.51*4/251;
const descent=profile([
  [-1.378,6.47273,-.2303,.5454,1.061],
  [-.894,4.576,-.118,.277,1.031],
  [-.47,2.926,-.037,.089,1.078],
  [-.17,1.749,-.007,.015,1.092],
  [0,1.088,.0,.0,1.092]
]);
export const physicalTime=scalar([[0,touch],[.267,.214],[.713,.548],[1.254,.946],[1.74,1.226],
  [2.11,1.44],[2.57,1.76],[3.08,2.257],[3.47,2.659],[4.189,3.49]]);
const core=curve([
  [-1.49,.065,-.096,.068,.16],[-.78,-.022,-.248,-.043,.19],[-.28,-.046,-.174,-.031,.205],
  [0,.0,-.113,.0,.215],[.21,.051,-.08,.011,.237]
]);
// After impact the point stays in the water below the bottom of the crater.
const thread=profile([
  [touch,.0,.975,.0,.215],[.201,.024,.127,.0,.248],[.353,.081,-.616,.1,.266],
  [.58,.123,-1.617,.16,.271],[.926,.077,-2.552,.284,.256],[1.356,-.074,-3.02,.227,.24],
  [1.74,-.137,-3.327,.07,.27],[2.12,-.081,-3.743,-.041,.277],[2.36,.00,-4.11,-.058,.284],
  [2.61,.15,-4.698,.024,.326],[2.93,.071,-5.651,.196,.358],[3.52,-.081,-6.836,.01,.439]
]);
const path=curve([
  // seconds from touch, azimuth, horizontal distance, height, target height,
  // horizontal lead, lens, roll, focus pull, aperture
  [-1.378,-.267,16.12,2.24,3.22,.548,31.66,.011,-.43,.025],
  [-.856,-.216,14.53,1.81,2.426,.375,29.86,.024,-.41,.022],
  [-.467,-.144,12.51,1.472,1.677,.23,28.3,.029,-.361,.021],
  [-.117,-.071,10.67,1.175,.976,.013,27.76,.016,-.247,.019],
  [0,-.043,10.16,1.126,.792,-.046,27.44,.008,-.161,.018],
  [.238,.022,9.47,1.187,.518,-.142,26.41,-.004,-.234,.016],
  [.61,.153,9.41,1.524,.717,-.113,25.49,-.021,-.873,.015],
  [1.021,.339,9.813,1.978,1.154,-.061,25.47,-.014,-1.537,.016],
  [1.524,.549,10.56,2.46,1.438,.12,25.57,.018,-2.138,.016],
  [1.977,.809,10.73,3.471,1.464,.316,26.76,.053,-2.317,.014],
  [2.377,1.162,10.631,5.124,1.218,.33,28.86,.118,-2.437,.012],
  [2.764,1.562,9.039,7.36,.74,.146,32.7,.141,-1.386,.014],
  [3.093,1.991,6.171,8.781,.166,-.096,35.9,.076,-.674,.012],
  [3.43,2.392,3.062,8.262,.739,-.193,38.11,-.033,-.127,.011],
  [3.776,2.716,1.263,6.77,1.191,-.084,42.76,-.126,-.916,.014],
  [4.04,2.917,.515,5.711,1.22,.071,53.07,-.151,-1.937,.011],
  [4.189,3.092,.254,5.159,.616,.043,60.324,-.122,-3.141,.008]
]);
const axis=profile([
  [2.677,1.237],[2.822,2.032],[3.007,2.950],[3.124,3.486],[3.212,3.867],
  [3.265,4.087],[3.318,4.299],[3.383,4.55],[3.447,4.79],[3.488,4.938],[3.51,5.016]
]);
export function tipOfJet(t){
  const [y]=axis(t);
  const tilt=cubic(2.458,3.19,t)*Math.max(.0,y-.06);
  return V(.061*tilt*sin(.853*y-2*t),y,.034*tilt*cos(.49*y-t));
}
export function impact(f,s){
  const a=f.time-CONTACT;
  const t=physicalTime(a);
  macroSea(f);
  f.shot='chalice';f.cut=POOL;f.local=s;
  const [az,d,h,y,dx,fov,roll,focus,aperture]=path(a);
  const R=RADIUS;
  const horizon=azimuth(az,0);
  const right=V().crossVectors(horizon,Y);
  const clearance=1.238*gauss(a,1.421,.706)+1.176*gauss(a,2.394,.63);
  f.eye=IMPACT.clone().addScaledVector(horizon,-(d+clearance)*R).addScaledVector(Y,h*R);
  f.at=IMPACT.clone().addScaledVector(Y,y*R).addScaledVector(right,dx*R);
  f.fov=fov;
  f.roll=roll;
  f.near=.003;
  f.focus=Math.max(R*.7,f.eye.distanceTo(f.at)+focus*R);
  f.aperture=aperture;
  if(f.time>17.86){
    const follow=ease(17.86,18.359,f.time);
    const tip=tipOfJet(t).multiplyScalar(R).add(IMPACT);
    const above=tip.clone();
    above.y=IMPACT.y+R*(h-.151*ease(18.073,18.35,f.time));
    const approach=ease(18.153,18.324,f.time);
    if(approach>0){
      // Move the entrance pupil within the tangent cone of the rising
      // crest. A soft lower bound preserves a positive near-plane gap.
      const gap=(above.y-tip.y)/R-.214*approach-.054;
      above.y=tip.y+R*(.054+.5*(gap+Math.hypot(gap,.043)));
    }
    const axisPoint=tip.clone();
    axisPoint.y=IMPACT.y+R*y;
    f.eye.lerp(above,follow);
    f.at.lerp(axisPoint,follow);
    f.up.crossVectors(right,f.at.clone().sub(f.eye)).normalize();
    f.focus=mix(f.focus,f.eye.distanceTo(tip)+R*.017,follow);
    f.aperture=mix(f.aperture,.0049,follow)*cubic(18.339,18.247,f.time);
    f.near=mix(.003,.000653,follow);
  }
  f.circle=.052;
  f.clock=12.25+s*.247;
  const c=IMPACT.clone();
  let heart;
  const glint=gauss(a,.101,.179),surge=gauss(a,1.195,.661);
  const dive=cubic(3.163,4.196,a);
  const gain=1.074+.477*glint+.516*surge+.981*cubic(.573,1.422,a)+1.381*dive;
  const glass=V4(gain,1.271,1.079,.714);
  if(a<0){
    const [alt,x,z,stretch]=descent(a);
    c.addScaledVector(V(x,alt,z),R);
    heart=V4(...core(a));
    const damp=cubic(-.041,-1.2,a);
    f.dew={center:c,radius:R,stretch,a:damp*.032,b:damp*.013,c:damp*.014,d:damp*.01,heart,glass};
    f.probe=c.clone();
    f.seed={head:false,path:dropPath,r:R*.246,span:1.303,curl:.086,lift:.63,width:.651,sparks:.314,size:.479,tail:.014,rate:.63};
  }else{
    heart=V4(...thread(t));
    f.dew={center:c,radius:R,visible:false,heart,glass,extras:spray};
    f.crown={time:t,origin:c,scale:R,refraction:V4(1.,.873,.193,.072)};
    f.sea.cutout=R*9.532;
    f.probe=c.clone().addScaledVector(Y,R*(1.088+.393*cubic(.075,.683,t)));
  }
  f.ember.set(c.x+R*heart.x,c.y+R*heart.y,c.z+R*heart.z,heart.w*R);
  f.power=.013+.014*glint+.019*surge;
  f.bloom=.241+.067*glint+.026*surge;
  f.threshold=.296;
  f.optical=V4(.086+.366*glint+.082*surge+.23*dive,.0,.024,.241);
  f.flash=.0056*glint;
  f.exposure=.828+.047*glint;
  f.grain=.0138;
  return f;
}
