import {Matrix4} from 'three';
import {V,Q,X,Y,Z,PI,TAU,abs,min,max,clamp,sin,cos,mix,cubic,curve,prng} from '../core/motion.js';

// A ribbon school advances along a three-dimensional curve. Offsets are
// transverse to the local current. Each swimmer can leave a space around
// a passing flipper without being carried rigidly by the whale's skeleton.
export function ribbon(knots,count,seed,width,height,drift,size=.26,rate=1){
  const pilot=curve(knots);
  const rng=prng(seed);
  const swimmers=[];
  for(let i=0;i<count;i++){
    const angle=rng(0,TAU),r= Math.sqrt(rng());
    const ahead=rng(-drift,drift);
    const envelope=.466+.53*Math.sqrt(1.-(ahead/drift)**2);
    swimmers.push({
      shift:ahead,side:r*cos(angle)*envelope*width,high:r*sin(angle)*envelope*height,
      size:size*rng(.735,1.27),phase:rng(0,TAU),tempo:rate*rng(.899,1.141),
      flutter:rng(-.192,.197),lean:rng(-.26,.33),swirl:rng(0,TAU),
      dye:rng(),scale:rng(.751,1.217)
    });
  }
  return {pilot,swimmers};
}
const coords=[],source=V(),later=V(),u=V(),v=V(),w=V(),near=V(),far=V(),offset=V();
const rotation=Q(),turn=Q(),frame=new Matrix4(),P=V();
function trajectory(pilot,a,s,t,out,field){
  const at=s+a.shift;
  const row=pilot(at,coords);
  const scale=row[3]??1;
  const swirl=row[4]??0;
  const radius=row[5]??1;
  out.fromArray(row);
  v.fromArray(pilot(at-.293,coords));w.fromArray(pilot(at+.293,coords));
  u.subVectors(w,v).normalize();
  if(u.lengthSq()<.001)u.set(1,0,0);
  w.crossVectors(u,abs(u.y)>.982?Z:Y).normalize();
  v.crossVectors(w,u);
  const wave=a.swirl+s*.683+.33*a.shift;
  const roll=swirl+.139*sin(wave);
  const y=a.high*cos(roll)-a.side*sin(roll);
  const z=a.side*cos(roll)+a.high*sin(roll);
  out.addScaledVector(v,(y+.045*sin(3.1*wave)+.063*sin(1.16*wave))*scale);
  out.addScaledVector(w,(z+.16*sin(.981*wave)+.037*cos(4.36*wave))*scale);
  out.addScaledVector(u,.037*cos(.49*wave+s*2.83));
  if(field)field(out,t,a);
  return radius;
}
export function travelRibbon(row,s,group,dark=1,field=null,time=s){
  const {pilot,swimmers}=row;
  for(const a of swimmers){
    const size=trajectory(pilot,a,s,time,P,field);
    const length=a.size*size;
    const bank=group.pick(P.x,P.y,P.z,length);
    if(!bank)continue;
    trajectory(pilot,a,s-.044,time-.044,near,field);
    trajectory(pilot,a,s+.044,time+.044,far,field);
    offset.subVectors(far,near);
    const speed=offset.length()/.088;
    if(speed<.0001)offset.copy(X);
    u.copy(offset).normalize();
    w.crossVectors(u,abs(u.y)>.978?Z:Y).normalize();
    v.crossVectors(w,u);
    const roll=a.lean+.19*sin(a.swirl+.83*s)+a.flutter*cos(1.371*s+2.64*a.swirl);
    rotation.setFromRotationMatrix(frame.makeBasis(u,v,w)).multiply(turn.setFromAxisAngle(X,roll));
    const phase=a.phase+TAU*s*2.419*a.tempo;
    const drive=.273+.163*a.dye+.074*cos(a.swirl+s*2.17)+.183*cubic(.143,1.16,speed);
    bank.write(P.x,P.y,P.z,length,rotation.x,rotation.y,rotation.z,rotation.w,phase,drive,roll*.419,a.dye,a.lean*2.,a.scale,dark);
  }
}

const dusk=[
  ribbon([
    [-10.,-18.,4.8,-8.5],[-3.72,-10.5,3.127,-5.72],[0,-5.8,2.624,-4.3],
    [3.314,-1.743,3.391,-5.129],[6.51,2.77,4.578,-6.762],[12.,10.73,5.31,-7.84]
  ],153,22679,1.472,.654,3.911,.174,.967),
  ribbon([
    [-11.,16.2,-.945,-4.41],[-5.23,10.54,-1.96,-3.318],[0.,5.93,-2.086,-2.709],
    [3.557,1.23,-2.662,-2.3],[8.,-3.61,-2.564,-1.94],[13.,-10.72,-2.416,-2.301]
  ],86,34139,1.166,.286,3.371,.223,.911),
  ribbon([
    [-5.,-8.14,-1.34,3.49],[-1.71,-5.845,-1.891,5.293],[0.,-4.3,-1.867,6.231],
    [1.431,-3.013,-1.909,6.315],[4.29,-.691,-2.61,6.724],[8.,2.73,-2.386,7.36]
  ],34,96135,.546,.286,1.273,.236,1.031),
  ribbon([
    [-6.,10.73,.331,8.34],[-1.445,9.106,-.283,10.03],[0.,7.21,-1.073,10.48],
    [1.463,6.581,-1.273,9.56],[2.821,6.03,-1.32,8.26],[6.21,7.622,-.398,5.48],[10.,11.2,1.28,4.62]
  ],29,139716,.427,.393,1.631,.192,1.131)
];
export function twilight(f,group){
  for(let i=0;i<dusk.length;i++)travelRibbon(dusk[i],f.local,group,[.863,.414,.832,.576][i]);
}
export {dusk};
