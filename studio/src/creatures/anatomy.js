// Morphology is described in metres in bind space. The animal faces +X.
// v=0 is the spine. v=.25 is starboard, .5 the belly, .75 port.
import {Vector3} from 'three';
import {V, clamp, mix, PI, TAU, sin, cos, abs, max, min, pow, sqrt, profile, scalar,
        prng, cubic, gauss, bump, noise2, fBm} from '../core/motion.js';

export const length=16, snout=6.08, eyeU=.292, eyeV=.2385;
export const Xat = u => snout-u*length;
export const Uat = x => (snout-x)/length;
export const shoulder=V(.54,-.41,1.205);
export const tailU=.917;
export const part = {hide:0, wing:1, tail:2, dorsal:3, node:4, lid:5, iris:6,
                     barnacle:7, cirrus:8, scar:9, throat:10, lip:11, blow:12};

// Longitudinal stations. Coordinate, crown, widest level, keel, half beam,
// dorsal and ventral roundness. The upper jaw has a low arched roof.
const trunk=[
  [.0000,.097,.093,.086,.005,.92,.92],
  [.0006,.153,.084,.015,.090,.92,.91],
  [.0025,.199,.071,-.072,.216,.91,.91],
  [.0070,.239,.054,-.171,.340,.93,.91],
  [.0140,.264,.043,-.259,.482,.95,.92],
  [.0240,.287,.040,-.350,.620,.97,.93],
  [.0490,.329,.052,-.515,.845,1.00,.93],
  [.0880,.388,.084,-.729,1.044,1.06,.94],
  [.1260,.505,.092,-.883,1.177,1.09,.96],
  [.1730,.676,.065,-1.054,1.302,1.08,.98],
  [.2140,.867,.008,-1.174,1.409,1.04,1.00],
  [.2570,1.121,-.025,-1.302,1.491,.99,.99],
  [.2870,1.287,-.026,-1.373,1.518,.98,1.00],
  [.3280,1.385,-.033,-1.448,1.529,1.00,1.01],
  [.3770,1.423,-.071,-1.508,1.503,1.04,1.05],
  [.4260,1.379,-.101,-1.513,1.437,1.07,1.07],
  [.4810,1.262,-.110,-1.442,1.309,1.11,1.09],
  [.5470,1.099,-.075,-1.277,1.091,1.16,1.12],
  [.6230,.910,-.010,-1.046,.870,1.22,1.15],
  [.6710,.822,.038,-.889,.724,1.27,1.17],
  [.7330,.750,.095,-.668,.562,1.34,1.22],
  [.8000,.617,.149,-.427,.394,1.44,1.28],
  [.8570,.479,.191,-.229,.264,1.48,1.38],
  [.8900,.383,.206,-.099,.207,1.37,1.32],
  [.9180,.329,.208,.025,.245,1.31,1.21],
];
const loft=profile([
  ...trunk,
  [.9440,.291,.202,.111,.184,1.12,1.03],
  [.9550,.257,.199,.139,.116,1.00,1.00],
  [.9640,.214,.199,.184,.026,1.00,1.00],
  [.9650,.201,.199,.197,.002,1.00,1.00]
]);
export const bodyEnd=.965;
// The fluid solver needs an unbroken overlap between the three fitted
// ellipsoid chains. Keep the fuller, submerged envelope through the notch.
const envelope=profile([...trunk,
  [.9440,.291,.198,.106,.321,1.12,1.03],
  [.9550,.241,.187,.128,.202,1.00,1.00],
  [.9640,.187,.174,.162,.030,1.00,1.00],
  [.9650,.173,.172,.171,.001,1.00,1.00]
]);
export function section(u,arr=[]){return envelope(u,arr);}

export const mouth=scalar([
  [0,.249],[.009,.223],[.042,.222],[.107,.232],[.157,.245],
  [.217,.261],[.258,.271],[.273,.267],[.279,.262],[.30,.262]
]);
const spow=(n,p)=>Math.sign(n)*pow(abs(n),p);
const temp=[];
export function hidePoint(u,v,out=V(),detail=1) {
  const [high,mid,low,width,top,bot]=loft(u,temp);
  const ct=cos(TAU*v),st=sin(TAU*v),sg=st<0?-1:1;
  const t=min(v,1-v);
  const r=ct>=0?top:bot;
  let y=mid+(ct>=0?high-mid:mid-low)*spow(ct,r);
  let z=width*pow(abs(st),r);
  let x=Xat(u);
  // The dorsal crest is wide at the blowholes and splits on its way to the rostrum.
  if(u<.42){
    y+=.063*gauss(z,0,.083+.48*u)*bump(.012,.045,.229,.30,u)*cubic(.16,.08,t);
    y+=.047*gauss(z,.15+.40*u,.08)*bump(.06,.17,.221,.295,u)*cubic(.16,.08,t);
    y+=.13*gauss(u,.265,.04)*gauss(z,.155,.21)*cubic(.16,.08,t);
    y-=.067*gauss(u,.264,.017)*gauss(z,.132,.055)*cubic(.16,.08,t);
    const dv=t-mouth(u), m=bump(.0001,.007,.270,.281,u);
    z+=m*(.046*gauss(dv,.019,.017)-.082*gauss(dv,0,.0065)+.022*gauss(dv,-.014,.013));
    y+=m*(.013*gauss(dv,-.014,.012)-.012*gauss(dv,.012,.011));
    const dist=Math.hypot((u-eyeU)*16,(t-eyeV)*8.4);
    z+=.045*gauss(dist,.241,.100)-.096*gauss(dist,0,.151)-.042*gauss(dist,.162,.057);
    z+=.05*gauss(t,eyeV-.022-.135*(u-eyeU),.014)*gauss(u,.30,.039);
    z+=.038*gauss(t,eyeV+.032,.016)*gauss(u,.29,.035);
  }
  // Muscular root of the pectoral, then a faint longitudinal ridge.
  z+=.115*gauss(u,.342,.041)*gauss(t,.309,.050);
  z+=.032*gauss(u,.53,.20)*gauss(t,.204+.028*sin(u*7),.022);
  y+=.127*gauss(u,.649,.044)*gauss(t,0,.050);
  y+=.045*gauss(u,.69,.070)*gauss(t,0,.10);
  // Converging throat grooves continue partway beyond the pectorals.
  if(t>.257 && u<.63) {
    const d=pleatUV(u,t);
    const a=pleatMask(u,t);
    const rib=(.5+.5*cos(TAU*d));
    const off=.0145*a*(.32-pow(rib,3.0))*cubic(.025,.15,width);
    y+=ct*off;z+=abs(st)*off;
  }
  if(detail){
    const n1=noise2(x*3.5,(y*1.3+z)*4.2,470)-.5;
    const n2=noise2(.8*x+z*1.1,y*1.1,50)-.5;
    const off=detail*(.012*n1+.035*n2)*bump(0,.07,.842,.94,u);
    y+=ct*off;z+=abs(st)*off;
  }
  return keel(out.set(x,y,sg*z));
}

export function pleatUV(u,t) {
  return (.5-t)*(95+10*sin(5.1*u)-15*cubic(.40,.62,u)) + .06*sin(32*u)*(.5-t);
}
export function pleatMask(u,t) {
  // Buccal grooves peter out where the shoulder carries the stroke.
  const sleeve=bump(.23,.309,.434,.511,u)*cubic(.478,.378,t);
  return cubic(.010,.06,u)*cubic(.615,.45,u)*cubic(.261,.30,t)*cubic(.015,.042,t-mouth(u))
    * cubic(.32,.15,.5-t+.20*cubic(.34,.625,u))*(1.-sleeve);
}

// The basis is right-handed: along (tailward), around, out.
export function frameAt(u,v){
  const e=.00002;
  const along=hidePoint(clamp(u+e),v).sub(hidePoint(clamp(u-e),v)).normalize();
  const around=hidePoint(u,v+e).sub(hidePoint(u,v-e)).normalize();
  const normal=V().crossVectors(along,around).normalize();
  around.crossVectors(normal,along).normalize();
  return {center:hidePoint(u,v),along,around,normal};
}

// Leading and trailing outlines of one pectoral laid out horizontally.
// Span, X of leading and trailing edges, height, half thickness, washout.
const pectoral=profile([
  [0,1.169,-.259,-.390,.258,.13],
  [.057,1.064,-.266,-.459,.293,.20],
  [.146,.767,-.392,-.630,.242,.26],
  [.266,.523,-.624,-.788,.174,.27],
  [.372,.309,-.836,-.893,.124,.21],
  [.487,.169,-1.074,-.995,.103,.155],
  [.583,-.017,-1.243,-1.057,.091,.082],
  [.712,-.324,-1.460,-1.048,.076,-.023],
  [.804,-.652,-1.634,-.979,.062,-.091],
  [.888,-1.045,-1.793,-.832,.047,-.124],
  [.941,-1.438,-1.874,-.664,.032,-.143],
  [.983,-1.777,-1.893,-.489,.015,-.163],
  [1,-1.921,-1.924,-.381,.001,-.177]
]);
const knobs=[[.098,.026,.060],[.168,.025,.077],[.241,.030,.101],[.319,.028,.118],
 [.402,.028,.125],[.479,.026,.102],[.548,.025,.095],[.612,.024,.091],
 [.673,.022,.076],[.737,.021,.077],[.791,.019,.067],[.838,.015,.046],[.878,.014,.032],
 [.916,.011,.020]];
const wingTemp=[];
export function wingPoint(u,v,side=1,out=V()) {
  const [lead,trail,midY,th,twist]=pectoral(u,wingTemp);
  const f=.5-.5*cos(v*TAU), c=1-2*f;
  let bumpX=0;
  for(const [m,r,a] of knobs)bumpX+=a*gauss(u,m,r*.68);
  let x=mix(lead+bumpX,trail,f);
  x+=pow(f,4)*(.011*sin(u*138)+.007*sin(u*310)+.012*sin(u*67))*bump(.1,.4,.88,1,u);
  let y=midY+th*(1-.48*f)*sin(v*TAU)+twist*c*(lead-trail)*.5;
  y+=.073*(1-c*c)*(lead-trail)*(.9-u);
  y+=.023*sin(u*27)*pow(f,2)*bump(.12,.5,.88,1,u);
  return out.set(x,y,(1.05+4.37*u)*side);
}

// The hydrodynamic blade has an inset root. The visible shoulder wraps
// around the ribs, then turns out to meet the same blade tangentially.
const jointEnd=.204;
const inner=V(),control=V(),outer=V(),slope=V();
export function chestV(x,y){
  const u=Uat(x);
  const [high,mid,low,,top,bot]=loft(u,temp);
  const h=y>=mid?high-mid:mid-low;
  const ca=spow(clamp((y-mid)/h,-1,1),1/(y>=mid?top:bot));
  return Math.acos(ca)/TAU;
}
function chest(x,y,side,target){
  const v=chestV(x,y);
  return hidePoint(Uat(x),side>0?v:1-v,target);
}
export function mantleUV(v){
  const c=cos(TAU*v),s=sin(TAU*v);
  const x=.249+.993*c,y=-.533+.194*c+.478*s*(1+.176*c)+.038*s*s;
  return [Uat(x),chestV(x,y)];
}
export function mantle(u,v,side=1,out=V()){
  if(u>=jointEnd)return wingPoint(u,v,side,out);
  const c=cos(TAU*v),s=sin(TAU*v);
  // The leading edge arises in a deep crease just behind the orbit.
  const x=.249+.993*c,y=-.533+.194*c+.478*s*(1+.176*c)+.038*s*s;
  chest(x,y,side,inner);
  chest(x-.217*c-.061,y-.229*s-.061*c-.026,side,control);
  control.z+=.007*side;
  wingPoint(jointEnd,v,side,outer);
  wingPoint(jointEnd+.00027,v,side,slope).sub(outer).multiplyScalar(-.055/.00027).add(outer);
  const t=u/jointEnd,r=1-t;
  return out.copy(inner).multiplyScalar(r*r*r)
    .addScaledVector(control,3*r*r*t)
    .addScaledVector(slope,3*r*t*t)
    .addScaledVector(outer,t*t*t);
}

// Hydrodynamic sections in the wide part of the flukes.
const fluke=profile([
  [0,-8.24,-9.339,.169,.161,.021],
  [.041,-8.32,-9.682,.175,.165,.021],
  [.120,-8.361,-9.753,.192,.158,.024],
  [.226,-8.318,-9.711,.218,.140,.030],
  [.377,-8.365,-9.645,.221,.116,.044],
  [.528,-8.462,-9.661,.205,.095,.071],
  [.703,-8.731,-9.744,.166,.079,.113],
  [.834,-9.091,-9.831,.187,.056,.135],
  [.934,-9.526,-9.935,.268,.032,.163],
  [.986,-9.825,-9.951,.377,.012,.184],
  [1,-9.940,-9.942,.438,.001,.203]
]);
const flukeTemp=[];
export function flukePoint(u,v,side=1,out=V()) {
  const [l,r,y0,th,twist]=fluke(u,flukeTemp), f=.5-.5*cos(v*TAU);
  let x=mix(l,r,f);
  x+=f**5*bump(0,.05,.92,1,u)*(.012*sin(88*u+.44*side)+.008*sin(u*143)+.003*sin(u*188));
  const y=y0+th*(1-.42*f)*sin(TAU*v)+(f-.5)*twist*(l-r)
    +.018*sin(18*u+side)*bump(0,.2,.87,1,u)*f;
  return out.set(x,y,side*(2.68*u));
}

// A sleeve over the caudal keel. Each lobe has its own closed root on the
// peduncle, which tapers beyond both roots to make the centre of the notch.
function keel(p){
  if(p.x< -8.627){
    const inset=gauss(p.z,0,.059)*cubic(-8.627,-9.493,p.x);
    p.x+=.103*inset;
  }
  return p;
}
export function stockUV(v){
  return [Uat(-8.599+.713*cos(TAU*v)),.25-.178*sin(TAU*v)];
}
const seat=.229;
export function blade(u,v,side=1,out=V()){
  if(u>=seat)return flukePoint(u,v,side,out);
  const c=cos(TAU*v),s=sin(TAU*v);
  const [station,around]=stockUV(v);
  hidePoint(station,side>0?around:1-around,inner);
  const m=Uat(-8.672+.627*c),n=.25-.147*s;
  hidePoint(m,side>0?n:1-n,control);
  control.z+=(.027+.035*s*s)*side;
  control.y+=(.012+.012*cubic(-.68,.85,c))*s;
  flukePoint(seat,v,side,outer);
  flukePoint(seat+.0002,v,side,slope).sub(outer).multiplyScalar(-.071/.0002).add(outer);
  slope.x-=.068*cubic(.1,-.99,c);
  slope.z-=.212*side*cubic(.24,-.99,c);
  const t=u/seat,r=1-t;
  return out.copy(inner).multiplyScalar(r*r*r)
    .addScaledVector(control,3*r*r*t)
    .addScaledVector(slope,3*r*t*t)
    .addScaledVector(outer,t*t*t);
}
const dorsal=profile([
  [0,-3.10,-4.79,.76,.17],
  [.16,-3.60,-4.674,.969,.128],
  [.32,-3.989,-4.559,1.113,.091],
  [.54,-4.199,-4.612,1.238,.068],
  [.74,-4.380,-4.728,1.362,.044],
  [.89,-4.539,-4.803,1.441,.027],
  [.96,-4.68,-4.821,1.477,.014],
  [1,-4.797,-4.802,1.483,.001]
]);
export function dorsalPoint(u,v,out=V()){
  const [l,r,h,w]=dorsal(u,wingTemp);
  return out.set(mix(l,r,.5-.5*cos(TAU*v)),h,w*sin(TAU*v));
}

export function tubercles(){
  const rng=prng(72458), items=[];
  for(const side of [-1,1]){
    for(let i=0;i<14;i++){
      const u=.009+.225*pow(i/13,1.3)+rng(-.002,.002);
      const r=(.043+.058*sin(PI*(.78*i/13+.125)))*rng(.82,1.07);
      const t=mouth(u)-rng(.029,.044)-.045*gauss(u,0,.048);
      items.push([u,side>0?t:1-t,r]);
    }
    for(let i=0;i<9;i++){
      const u=.032+.177*i/8+rng(-.006,.006);
      const t=.075+rng(-.017,.014);
      items.push([u,side>0?t:1-t,rng(.041,.079)]);
    }
    for(let i=0;i<8;i++){
      const u=.006+.155*pow(i/7,1.5)+rng(-.001,.001);
      const t=mouth(u)+rng(.04,.085);
      items.push([u,side>0?t:1-t,rng(.036,.066)]);
    }
  }
  for(let i=0;i<13;i++){
    const u=.012+.215*i/12+rng(-.0027,.0027);
    let v=rng(-.010,.010);
    items.push([u,v<0?v+1:v,rng(.055,.099)]);
  }
  return items;
}
