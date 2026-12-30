// Sample the same rig used at playback into overlapping, moving ellipsoids.
// The solver obtains solid velocities by differentiating material points.
import fs from 'node:fs';
import {V,Q,X,Y,Z,rotate,clamp,mix,PI,TAU,DEG} from '../../src/core/motion.js';
import {Skeleton,posture,backJoint,wingJoint,tailJoint} from '../../src/creatures/skeleton.js';
import {hidePoint,wingPoint,flukePoint,dorsalPoint,Xat,Uat,section} from '../../src/creatures/anatomy.js';
import {flight} from '../../src/shots/flight.js';

const rig=new Skeleton();
const hull=[];
const add=(j,p,r,q=Q())=>hull.push({j,p,r,q});
for(let i=0;i<93;i++){
  const u=.002+i/92*.951, [b,mid,h,w]=section(u);
  const rx=clamp(.176+.41*w,.198,.638);
  add(backJoint(u),V(Xat(u),.5*(b+h),0),V(rx,(b-h)*.498,w*.99));
}
for(const side of [-1,1])for(const tail of [false,true]){
  const shape=tail?flukePoint:wingPoint, count=tail?21:32;
  for(let i=0;i<count;i++){
    const u=(.37+i)/count;
    const l=shape(u,0,side), r=shape(u,.5,side), up=shape(u,.25,side), down=shape(u,.75,side);
    const angle=Math.atan2(l.y-r.y,l.x-r.x);
    const size=V(l.distanceTo(r)*.502,Math.max(.045,.5*up.distanceTo(down)),tail?.201:.212);
    const pos=l.clone().lerp(r,.5);
    add(tail?tailJoint(u,side):wingJoint(u,side),pos,size,rotate(Z,angle));
  }
}
for(let i=0;i<6;i++){
  const u=(i+.18)/6;
  const a=dorsalPoint(u,0),b=dorsalPoint(u,.5),p=a.clone().lerp(b,.5);
  add(backJoint(Uat(p.x)),p,V(a.distanceTo(b)*.49,.135,Math.abs(dorsalPoint(u,.25).z)));
}

const t0=-.74,t1=3.78,rate=100,count=1+Math.round((t1-t0)*rate);
const row=10;
const cells=hull.length;
let data=new Float32Array(4+count*cells*row);
data.set([count,cells,t0,rate]);
function at(t,i){
  const pose=flight(t);
  rig.solve(posture(t,pose));
  const transform=v=>v.applyQuaternion(pose.rotation).add(pose.position);
  let off=4+i*row*cells;
  for(const {j,p,r,q} of hull){
    const a=Math.floor(j);
    const position=transform(rig.point(p,j));
    const orientation=Q().copy(rig.bones[a].q).slerp(rig.bones[a+1].q,j-a)
      .multiply(q).premultiply(pose.rotation);
    position.toArray(data,off);r.toArray(data,off+3);
    orientation.toArray(data,off+6);off+=row;
  }
  if(i%25===24||Math.abs(t)<.001){
    const nose=transform(rig.point(hidePoint(0,0),0));
    const l=transform(rig.point(wingPoint(1,0,-1),wingJoint(1,-1)));
    const r=transform(rig.point(wingPoint(1,0,1),wingJoint(1,1)));
    const fin=transform(rig.point(flukePoint(.93,0,1),tailJoint(.93,1)));
    console.log([t,nose.x,nose.y,pose.position.y,l.y,r.y,fin.y].map(v=>v.toFixed(2).padStart(7)).join(' '));
  }
}
console.log('   time  nose X  nose Y  center     LH      RH     tail');
for(let i=0;i<count;i++)at(t0+i/rate,i);
fs.writeFileSync(process.argv[2]||'qa/tmp/whale.hull',new Uint8Array(data.buffer));
