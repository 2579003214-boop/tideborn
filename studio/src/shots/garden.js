import {V,V4,PI,DEG,cos,sin,curve,cubic,profile,ease,mix,bump,gauss} from '../core/motion.js';
import {GARDEN} from './plunge.js';

export const CURRENT=27.55;

const procession=curve([
  [-1.84,-1.418,3.554,.114,.017],
  [-.98,-1.192,2.517,.252,.016],
  [-.29,-.919,1.391,.338,.0174],
  [0,-.72,.95,.378,.01785],
  [.342,-.416,.657,.326,.01743],
  [.557,-.226,.531,.307,.0169],
  [.714,-.069,.467,.294,.017],
  [.895,.113,.394,.346,.0166],
  [1.188,.342,.273,.391,.0161],
  [1.461,.489,.067,.326,.0159],
  [1.709,.594,-.153,.186,.0164],
  [1.931,.723,-.318,-.005,.0178],
  [2.478,1.337,-.634,-.616,.021],
  [2.856,1.725,-.943,-1.185,.023],
  [3.219,1.976,-1.186,-1.82,.025],
  [3.631,1.974,-1.426,-2.542,.026],
  [3.983,1.666,-1.758,-3.114,.027],
  [4.28,1.27,-2.17,-3.618,.029],
  [4.85,.443,-3.193,-4.581,.0331],
  [5.26,.126,-4.078,-5.522,.034]
]);
export function visitor(t){
  const [x,y,z,r]=procession(t-GARDEN);
  const p=V(x,y,z);p.w=r;
  return p;
}
const travelling=curve([
  // Physical eye, off-axis target, lens, roll, aperture
  [0,-1.516,1.989,2.163, -.65,1.209,.225, 35.97,-.108,.0083],
  [.352,-1.213,1.894,1.631, -.429,.679,.139, 34.42,-.117,.0095],
  [.702,-.761,1.688,1.225, -.21,.324,.088, 32.47,-.083,.0128],
  [1.156,-.144,1.054,1.184, .077,.217,.123, 34.95,.077,.0112],
  [1.492,.367,.395,1.206, .222,.062,.087, 36.741,.192,.0129],
  [1.937,1.036,-.108,1.135, .691,-.159,-.015, 43.115,.164,.0117],
  [2.471,1.847,-.389,1.31,1.296,-.559,-.642, 44.28,.065,.0096],
  [2.89,2.598,-.58,1.361,1.774,-.922,-1.237,42.76,-.098,.0071],
  [3.346,3.175,-.863,1.326,2.087,-1.319,-1.936,40.54,-.192,.0061],
  [3.631,3.337,-1.066,1.244,2.168,-1.537,-2.274,39.87,-.203,.0043],
  [4.28,3.112,-1.625,1.003,1.847,-1.987,-2.939,38.52,-.161,.0039],
  [4.85,2.182,-2.311,.58,.98,-2.854,-3.391,38.71,-.046,.0038]
]);

export function garden(f,s){
  f.shot='medusae';f.local=s;f.cut=GARDEN;
  f.clock=5.106+s*.864;
  const [x,y,z,ax,ay,az,lens,roll,stop]=travelling(s);
  f.eye=V(x,y,z);
  f.at=V(ax,ay,az);
  f.fov=lens;f.roll=roll;
  f.aperture=stop*mix(.533,.238,bump(.286,1.115,1.973,2.647,s));
  const p=visitor(f.time);
  const scope=f.at.clone().sub(f.eye).normalize();
  const bead=p.clone().sub(f.eye).dot(scope);
  const jelly=V(.087,.141,.19).sub(f.eye).dot(scope);
  const close=bump(.272,.92,1.345,1.913,s);
  f.focus=mix(bead,jelly,.526*close);
  f.circle=.035;
  f.near=.009;f.far=119;
  f.under=1;f.shadow=false;f.region=1.651;
  f.surface=15.781;
  const water=ease(.72,2.719,s);
  f.sun=V(-.293,.741,-.522).lerp(V(.105,.554,-.825),water).normalize();
  f.key.set(.426,1.301,1.84).lerp(V(.176,1.88,2.17),water);
  f.veil.set(.024,.172,.251).lerp(V(.041,.187,.286),water);
  f.horizon.set(.002,.0125,.043);
  f.deep.set(.00024,.00087,.0039);
  f.haze.set(.216,.132,.089).lerp(V(.186,.139,.097),water);
  f.ambient.set(.019,.089,.16);
  f.beams=.748+.542*water;
  const chime=gauss(s,.714,.181)+.738*gauss(s,3.631,.294);
  f.power=(41+59*chime)*p.w*p.w;
  f.ember.set(p.x,p.y,p.z,p.w);
  f.seed={path:visitor,light:3.441+chime*1.023,halo:1.946,span:1.425,curl:.28,sparks:.617,
    width:.725,size:.931,lift:.667,rate:.846,tail:.892,flare:.273};
  f.jellies={time:s,glow:.787+.227*water,reply:.776+.58*water,far:.861+.169*water,
    emphasis:.62+.203*water,group:'drift'};
  f.plankton={scale:.312,light:1.918,size:1.973,warm:.137,drift:.614,focus:.792,density:.93,shutter:.594};
  f.optical=V4(.141+.291*chime,.0,-.023,.137);
  f.exposure=.748;
  f.bloom=.357+.053*chime+.053*water;
  f.threshold=.221;
  f.vignette=.492;
  f.contrast=1.048+.05*water;
  f.saturation=1.072;
  f.distort=.016;
  f.fringe=.000846;
  return f;
}
