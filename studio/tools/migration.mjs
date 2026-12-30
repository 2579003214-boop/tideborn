import './geometry-hook.mjs';
import {V,X,Y,Z,DEG,TAU,PI} from '../src/core/motion.js';
import {drift,swim,exumbrella} from '../src/creatures/colony.js';
import {frame} from '../src/core/frame.js';
import {garden,CURRENT} from '../src/shots/garden.js';
import {GARDEN} from '../src/shots/plunge.js';
export function gate(f,p){
  const forward=f.at.clone().sub(f.eye).normalize();
  const right=V().crossVectors(forward,f.up).normalize().applyAxisAngle(forward,-f.roll);
  const up=V().crossVectors(right,forward);
  const v=p.clone().sub(f.eye),z=v.dot(forward);
  const h=2*z*Math.tan(.5*f.fov*DEG);
  return [.5+v.dot(right)/(2.32*h),.5-v.dot(up)/h,z,h];
}
export function gap(a,s,probe){
  const {p,q}=swim(a,s);
  const point=V().copy(probe).sub(p).applyQuaternion(q.invert()).divideScalar(a.r);
  const angle=Math.atan2(point.z,point.x);
  const r=Math.hypot(point.x,point.z);
  let best=1e5,foot=0,inside=false;
  const o=V();
  for(let j=0;j<=80;j++){
    let u=j/80;
    exumbrella(a,s,angle,u,o);
    const d2=o.distanceToSquared(point);
    if(d2<best){best=d2;foot=u;}
    if(Math.hypot(o.x,o.z)>r&&o.y>point.y&&point.y>-.063)inside=true;
  }
  return {gap:(inside?-1:1)*Math.sqrt(best)*a.r,foot};
}
export function travelCheck(show=false){
  let nearEye=1e4,which=0,where=0,smallest=99,center=0;
  const route=[];
  const minmax=[99,99,-99,-99];
  const stats=drift.slice(0,12).map(a=>[a.id,999,0,0,0]);
  for(let i=0;i<=440;i++){
    const s=(CURRENT-GARDEN)*i/440;
    const f=garden(frame(GARDEN+s),s);
    const [sx,sy,z,h]=gate(f,V().copy(f.ember));
    minmax[0]=Math.min(minmax[0],sx);minmax[1]=Math.min(minmax[1],sy);
    minmax[2]=Math.max(minmax[2],sx);minmax[3]=Math.max(minmax[3],sy);
    let primary=drift[s>2.057?1:0];
    let aa=swim(primary,s);
    let [cx,cy,dz,dh]=gate(f,aa.p);
    let dist=primary.r*2/dh;
    if(i%22===0)route.push([s,sx,sy,1080*f.ember.w/h,cx,cy,dist,f.focus,dz]);
    for(const a of drift.slice(0,12)){
      const {p}=swim(a,s);
      const camera=f.eye.distanceTo(p)/a.r;
      if(camera<nearEye){nearEye=camera;which=a.id;where=s;}
      if(p.distanceTo(f.ember)>a.r*2)continue;
      const {gap:signed,foot}=gap(a,s,f.ember);
      const clearance=signed-f.ember.w;
      const rec=stats[a.id-1];
      if(clearance<rec[1]){rec[1]=clearance;rec[2]=s;rec[3]=foot;rec[4]=Math.hypot(p.x-f.ember.x,p.z-f.ember.z);}
      if(clearance<smallest){smallest=clearance;center=s;}
    }
  }
  const close=stats.filter(a=>a[1]<3);
  if(show){
    console.log('time   seedX seedY px     bellX bellY width/h  focus  depth');
    for(const row of route)console.log(row.map(v=>v.toFixed(3).padStart(6)).join(' '));
    console.log('bell, closest gap, s, u, radial');
    for(const r of close)console.log(r.map(x=>x.toFixed(4)).join(' '));
  }
  return {nearEye,which,where,smallest,center,minmax,close};
}
if(process.argv[1]?.endsWith('migration.mjs')){
  const {close,...result}=travelCheck(true);console.log(result);
}
