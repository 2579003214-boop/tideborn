import {V,V4,X,Y,Z,PI,TAU,DEG,rotate,fromBasis,cubic,mix,ease,gauss,curve,profile,scalar,clamp,sin,cos,bump,prng} from '../core/motion.js';
import {wingTip} from '../creatures/coastbird/armature.js';
import {frameSun} from './sunward.js';

export const TOUCHDOWN=107.2688;
export const SLIP=105.742;
export const BEAD=.01221;
export const SEVER=105.811;
const gravity=9.81;
// Satellite spray. Ejection starts as the vane goes below the surface,
// later generations are stripped from the receding liquid thread.
const drops=[];
const dice=prng(172836);
const start=V(-4.300084996,0,12.98266422);
const forward=V(-.976411492,0,.215918037);
const lateral=V(-.215918037,0,-.976411492);
for(let i=0;i<205;i++){
  const t=dice.normal(104.345,.06);
  const phi=dice(-1.,1.);
  const dx=t-104.313;
  const side=dice()<.57?-1.:1.;
  const pos=start.clone().addScaledVector(forward,1.049*dx-.0017)
      .addScaledVector(lateral,.00128*side-.048*(Math.sqrt(.00081+dx*dx)-.028));
  const r=dice(.000137,.0004)+Math.pow(dice(),3.3)*.00101;
  const speed=dice(.071,.534)+.447*phi*phi;
  const vel=V(0,dice(.24,.75)*(.87+.23*phi),0)
    .addScaledVector(lateral,side*speed).addScaledVector(forward,dice(.47,3.093)+.316*phi);
  drops.push({t:clamp(t,104.212,104.49),pos,vel,r,shine:dice(.0,.81)});
}
for(let i=0;i<43;i++){
  const t=dice(104.489,104.769);
  const r=dice(.00026,.000894)+(i%14===0?.00066:0);
  const vel=V(0,dice(-.049,.226),0)
    .addScaledVector(lateral,dice(-.36,.31)).addScaledVector(forward,dice(2.131,5.013));
  drops.push({t,vel,r,shine:dice(.031,1.01)});
}
const s=V();
function grains(beads,f){
  const t=f.time;
  if(t>=SEVER)pinch(beads,f);
  if(t>105.823)return;
  for(const a of drops){
    if(t<a.t||!a.pos)continue;
    const dt=(t-a.t)/6.25;
    s.copy(a.pos).addScaledVector(a.vel,dt);
    s.y-=4.905*dt*dt;
    const amp=ease(0,.0042,dt)*cubic(-.0007,.00136,s.y);
    const r=a.r*amp;
    if(s.y<-.00031||r<.00005||s.distanceToSquared(f.eye)>.91)continue;
    beads.place(s.x,s.y,s.z,r,1.+.108*sin(dt*83.+a.t),.028,.012,.012,.007,a.shine*(.32+1.13*pulse(t,a.t)));
  }
}
function pulse(t,a){return gauss(t,a+.174,.047);}
function pinch(beads,f){
  const t=f.time,dt=t-SEVER;
  if(dt<0.||dt>.441)return;
  const {origin,velocity,axis}=anchor.breakup;
  for(let i=-1;i<=1;i++){
    const u=dt-.0031*Math.abs(i);
    if(u<.0)continue;
    const along=i*(.00071+u*.053);
    s.copy(origin).addScaledVector(axis,along).addScaledVector(velocity,dt)
      .addScaledVector(lateral,dt*(.019-.068*i*i));
    s.y+=u*(.084-.018*i-.379*u);
    const radius=(i===0?.000702:i<0?.000219:.000314)*cubic(.0,.014,u)*cubic(.441,.313,dt);
    const relax=Math.exp(-29.*u);
    beads.place(s.x,s.y,s.z,radius,1.+relax*.52*cos(u*108.-i*.318),.028,.012,.015,.01,.374);
  }
  // The attached end contracts back to a pearl on the last barb.
  if(t>SEVER+.048&&f.herald){
    const p=wingTip(f.herald);
    const r=.000893*cubic(.047,.067,dt);
    beads.place(p.x,p.y,p.z,r,1.049+.168*Math.exp(-21.*(dt-.047))*sin(93.*dt),.029,.011,.023,.013,.193);
  }
}
function attached(t,tip){
  const turn=ease(104.515,104.933,t);
  const k=cubic(105.279,SLIP,t);
  const lift=1.022+.083*turn+.209*k+.042*sin(12.863*t)*turn;
  const a=.0071+.163*k;
  const wet=cubic(104.459,104.736,t);
  const centre=tip.clone().addScaledVector(forward,-wet*(.0011+.00163*k));
  centre.y-=BEAD*wet*(.477+.273*turn+1.173*k);
  return {centre,lift,a};
}
let anchor=null;
const travel=profile([
  [0,0],[.131,.072],[.274,.162],[.541,.337],[.81,.544],[.994,.709],
  [1.16,.857],[1.329,.96],[1.466,.9932],[TOUCHDOWN-SLIP,1]
]);
const ejection=1.331;
function airborne(t){
  const a=t-SLIP;
  const b=anchor.centre;
  const h=b.y-BEAD*1.0131;
  const land=(ejection+Math.sqrt(ejection*ejection+2*gravity*h))/gravity;
  const u=travel(a)[0],physicalTime=land*u;
  const pos=b.clone().addScaledVector(forward,.20863*(1.-Math.exp(-3.274*a)));
  pos.y=b.y+(ejection-4.905*physicalTime)*physicalTime;
  const damp=Math.exp(-3.94*a)*ease(1.486,1.1,a);
  const lift=1.+damp*((anchor.lift-1.)*cos(17.73*a)-.027*sin(17.73*a))
    +.051*cubic(1.058,1.5268,a);
  return {centre:pos,lift,a:anchor.a*damp*cos(24.17*a)};
}

// Intersect the true line from the drop centre to the bent vane with
// the same unsmoothed capillary surface used in drop.frag.glsl.
export function tether(t,tip,dew){
  if(t<=105.373||t>=SEVER+.078)return null;
  const v=tip.clone().sub(dew.center).multiplyScalar(1/dew.radius);
  const distance=v.length();
  v.multiplyScalar(1/distance);
  const s=Math.sqrt(dew.stretch);
  // The crown leans with the accelerating wing. A shear preserves volume.
  const lean=.577*cubic(105.41,105.662,t)*cubic(SEVER+.067,SEVER-.019,t);
  const drift=lean*dew.stretch*s/Math.max(.7,v.y);
  const tiltX=v.x*drift,tiltZ=v.z*drift;
  const y=v.y/dew.stretch,x=v.x*s-tiltX*y,z=v.z*s-tiltZ*y;
  const c1=1.5*dew.a*y;
  const c2=x*x+y*y+z*z-dew.b*(x*x-z*z)-2*dew.c*x*z;
  const c3=-2.5*dew.a*y*y*y-dew.d*y*(x*x-z*z);
  let base=1/Math.sqrt(c2);
  for(let i=0;i<7;i++)
    base-=(base*(c1+base*(c2+base*c3))-1)/(c1+base*(2*c2+3*base*c3));
  const span=distance-base;
  const wet=cubic(-.201,.019,span)*cubic(SEVER+.078,SEVER+.05,t);
  if(wet<.0001)return null;
  const neck=cubic(105.594,105.756,t),part=cubic(105.741,SEVER,t);
  const recoil=cubic(SEVER,SEVER+.058,t);
  const radius=wet*(.174-.065*neck-.017*part);
  return {v,base,span,radius,part,recoil,tiltX,tiltZ};
}
const focusTrack=curve([
  // z, vfov, roll, bead XY, sun XY
  [105.31,.398,22.437,.04,.518,.553,.616,-.23],
  [105.747,.2821,21.727,.031,.482,.498,.722,.117],
  [105.957,.2151,20.347,.023,.463,.478,.761,.214],
  [106.173,.1579,18.859,.01,.466,.473,.799,.274],
  [106.533,.1276,17.926,-.011,.493,.508,.794,.297],
  [106.794,.1246,18.579,-.019,.508,.531,.738,.204],
  [106.999,.1264,19.52,-.018,.516,.509,.648,.046],
  [107.164,.1371,20.766,-.012,.508,.471,.557,-.097],
  [107.2688,.1477,21.798,-.01,.501,.423,.503,-.182],
  [107.54,.1826,23.817,.004,.493,.433,.347,-.296],
  [107.96,.2019,24.678,.017,.487,.508,.237,-.437],
  [108.49,.236,25.136,.009,.497,.535,.221,-.74],
  [108.91,.292,25.08,.003,.499,.541,.438,-1.48],
  [109.231,.367,26.42,-.012,.499,.519,.713,-2.76],
  [109.553,.501,27.38,-.014,.5,.51,.947,-4.76]
]);
export function focusWater(f,p){
  const t=f.time;
  const follow=ease(105.551,105.973,t);
  const old=follow<1.?[f.eye,f.at,f.focus,f.roll,f.fov]:null;
  frameSun(f,p,...focusTrack(t));
  f.focus-=BEAD*(.592-.217*gauss(t,106.652,.371));
  if(old){
    const a=f.at.clone().sub(f.eye).normalize();
    const b=old[1].clone().sub(old[0]).normalize();
    f.eye.lerp(old[0],1.-follow);
    f.at=f.eye.clone().addScaledVector(b.lerp(a,follow),1.);
    f.focus=mix(old[2],f.focus,follow);
    f.roll=mix(old[3],f.roll,follow);f.fov=mix(old[4],f.fov,follow);
  }
  const lens=cubic(105.65,106.39,t);
  f.near=mix(f.near,.0019,follow);
  f.aperture=mix(f.aperture,.019+.0047*lens,follow);
  f.circle=mix(f.circle,.042,follow);
  // Let each patch of water regain its own wave amplitude as the focus
  // leaves the wing. Moving a single cutoff radius would sweep an
  // artificial wave front right through the reflection of the sun.
  if(old)f.sea.shelter={pool:f.sea.pool,weight:1.-follow};
  f.sea.center=mix(f.sea.center??.0092,.0092,follow);
  f.sea.rough=mix(f.sea.rough,.01265,follow);
  f.sea.reflection=mix(f.sea.reflection,.547,follow);
  f.sea.pool=V4(p.x,p.z,BEAD*10.031,.616);
  f.bloom=mix(f.bloom,.117+.057*gauss(t,TOUCHDOWN,.176),follow);
  f.threshold=mix(f.threshold,.459,follow);
  f.exposure=mix(f.exposure,.508-.027*lens,follow);
  f.vignette=mix(f.vignette,.374+.061*lens,follow);
  f.streak=mix(f.streak,.044,follow);
  f.shadowWeight=1.-follow;
  f.shadow=f.shadowWeight>0;
}

function swimmer(f){
  const t=f.time;
  const alpha=bump(105.451,106.096,106.844,107.209,t);
  if(alpha<.00001)return;
  const D=f.at.clone().sub(f.eye).normalize();
  const R=V().crossVectors(D,Y).normalize().applyAxisAngle(D,-f.roll);
  const U=V().crossVectors(R,D);
  const Q=fromBasis(R,U,D.negate());
  const q=t-106.43;
  const turn=ease(105.69,107.171,t);
  const rot=Q.clone().multiply(rotate(Y,PI-.163-.268*sin(3.716*q)))
    .multiply(rotate(Z,.491-.827*turn)).multiply(rotate(X,-.587-.351*gauss(q,.034,.282)+.127*turn));
  const scale=.0624+.00349*cos(3.434*q);
  const position=V(.161-.314*turn,-.084+.171*turn,.013-.086*turn).applyQuaternion(Q);
  position.add(V(1.79,0,0).multiplyScalar(scale).applyQuaternion(rot));
  f.memory={alpha,position,rotation:rot,scale,
    drive:.91,phase:-.268+q*4.916,turn:.167*sin(3.76*q),spread:-.329,
    sweep:.08+.126*sin(q*2.79),curl:.098*sin(q*5.),gold:1.235,glow:.927};
}
function meniscus(t,state,alpha){
  return {center:state.centre,radius:BEAD,stretch:state.lift,a:state.a,
    b:.017*sin(t*8.12)*alpha,c:.018*sin(14.3*t)*alpha,d:.012*cos(11.12*t)*alpha};
}
function fracture(pose){
  const waist=t=>{
    const part=meniscus(t,airborne(t),1.);
    const point=wingTip(pose(t));
    const {v,base,span}=tether(t,point,part);
    return {origin:part.center.clone().addScaledVector(v,BEAD*(base+.484*span)),axis:v};
  };
  const seam=waist(SEVER);
  seam.velocity=waist(SEVER+.00013).origin.sub(waist(SEVER-.00013).origin).multiplyScalar(1/.00026);
  return seam;
}
function anchorPoint(pose){
  if(!anchor){
    const point=q=>wingTip(pose(q));
    anchor=attached(SLIP,point(SLIP));
    anchor.low=pose(104.313);
    anchor.breakup=fracture(pose);
    for(const a of drops){
      if(a.pos)continue;
      a.pos=point(a.t);a.pos.y-=.0041;
    }
  }
}
export function waterBead(f,tip,pose){
  const t=f.time;
  if(t<104.172)return;
  anchorPoint(pose);
  const blow=cubic(104.459,104.736,t);
  const off=t>SLIP;
  const {centre:c,lift,a}=off?airborne(t):attached(t,tip);
  const r=BEAD*Math.max(.001,blow);
  const alpha=bump(104.443,104.898,106.017,106.449,t);
  const after=cubic(106.687,107.206,t);
  const flash=gauss(t,105.433,.137);
  const contact=ease(107.048,TOUCHDOWN,t);
  const strike=contact*gauss(t,107.279,.116);
  const light=.113+1.141*alpha+.657*after+.269*flash+.003*contact+.417*strike;
  const heart=V4(.157*sin(9.06*t),-.039+.11*cos(5.923*t),.121*sin(6.1*t),.193-.046*after);
  f.dew={...meniscus(t,{centre:c,lift,a},alpha),radius:r,
    heart,glass:V4(light,1.061,.871,.53),visible:blow>.011,extras:grains,low:anchor.low};
  f.dew.ligament=tether(t,tip,f.dew);
  f.ember.set(c.x+r*heart.x,c.y+r*heart.y,c.z+r*heart.z,r*heart.w);
  f.power=.00273*blow;
  f.probe=c.clone();f.probe.y=Math.max(.0151,c.y);
  if(t>=105.551)focusWater(f,c);
  f.exposure+=.066*strike;
  f.bloom+=.036*strike;
  f.optical=V4(.039*alpha+.172*flash+.053*contact+.103*strike,
    .217-.127*cubic(104.94,106.33,t),mix(-.041,.012,contact),mix(.392,.144,contact));
  swimmer(f);
}
const current=scalar([
  [107.26,.113],[107.2688,.169606299],[107.418,.91],[107.781,1.979],
  [108.095,2.968],[108.404,3.953],[108.77,5.321],[109.128,6.674],
  [109.601,8.558],[110.44,12.461],[111.64,17.218],[113.88,24.813],[116,29.492]
]);
const height=scalar([
  [107.2688,1.0131],[107.376,.781],[107.571,.396],[107.876,.041],[108.056,-.038],
  [108.398,.091],[108.844,.043],[109.519,.0]
]);
export function finalSea(f,pose){
  const t=f.time;
  f.shot=t<110.45?'home':'tideborn';f.cut=t<110.45?TOUCHDOWN:110.45;
  f.local=t-f.cut;
  anchorPoint(pose);
  const origin=airborne(TOUCHDOWN).centre;origin.y=0;
  const radius=BEAD;
  const p=origin.clone().addScaledVector(Y,radius*height(t));
  const age=current(t);
  const overhead=ease(108.884,110.9,t);
  const close=ease(108.784,110.671,t);
  const last=cubic(110.26,115.69,t);
  const blue=cubic(108.317,110.329,t);
  const blend=cubic(6.4451,8.549,age);
  const strike=gauss(t,107.279,.116);
  const lastNote=gauss(t,111.622,.309);
  f.terns=null;
  f.sea.large=.073;
  f.sea.strength.multiplyScalar(.683);
  f.air.focus=t<108.429;
  focusWater(f,p);
  if(overhead>0.){
    const centre=p.clone().add(V(.007*last,.0,-.0026*last));
    const eye=centre.clone().add(V(.037-.016*last,.747+.191*last,.074+.029*last));
    f.eye.lerp(eye,overhead);f.at.lerp(centre,overhead);
    f.fov=mix(f.fov,26.746,overhead);
    f.roll=mix(f.roll,-.039+.021*last,overhead);
    f.focus=mix(f.focus,f.eye.distanceTo(centre),overhead);
    f.near=mix(.0019,.014,overhead);
  }
  f.aperture*=1.-close;
  f.sea.after={origin,radius,age,alpha:blend,blue,gold:.718+.138*lastNote,
      light:.816+.317*lastNote,ring:t-111.637};
  f.sea.pool=V4(origin.x,origin.z,mix(BEAD*10.031,.738,close),mix(.616,1.351,close));
  f.sea.center=mix(.0092,.015,close);
  f.sea.angle=mix(1.14,PI,cubic(108.489,109.389,t));
  f.optical=V4((.053+.103*strike)*(1.-blue),.09*(1.-blue),.012,.144);
  f.exposure+=.066*strike+.119*blue;
  f.bloom+=.036*strike+.039*blue;
  f.streak*=1.-blue;
  f.grain=.013;
  f.power=.00273*(1.-blue);
  f.ember.set(origin.x,p.y,origin.z,radius*.147);
  if(age<8.552){
    const glow=.773+.417*strike-.35*cubic(.164,2.1,age)+.376*gauss(age,3.986,.813);
    const landing=1.-ease(.673,1.174,age);
    const held=1.-ease(TOUCHDOWN,TOUCHDOWN+.104,t);
    const y=mix(-.085-.351*cubic(.18,.853,age),-.039+.11*cos(5.923*t),held);
    const heart=V4(.157*sin(9.06*t),height(t)+y,.121*sin(6.1*t),.147);
    f.ember.x+=held*radius*heart.x;
    f.ember.y+=held*radius*y;
    f.ember.z+=held*radius*heart.z;
    const glass=V4(glow,1.061,.871,.53);
    f.dew={center:origin,radius,visible:false,heart,glass};
    f.crown={hush:true,time:age,origin,scale:radius,ripple:.099,opacity:1.-blend,landing,
      halo:.727*gauss(age,3.97,.771),refraction:V4(1.004,.673,.163,.078)};
    f.sea.cutout=radius*9.536;
    f.probe=origin.clone().addScaledVector(Y,radius*(1.237+.417*cubic(.149,1.519,age)));
  }
  f.title=bump(110.309,111.819,113.86,115.721,t);
  f.fade=1.-ease(113.654,115.931,t);
  return f;
}
