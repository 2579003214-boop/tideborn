// Collision and photographic references for the fish crossing the shoulder.
import '../../tools/geometry-hook.mjs';
import {writeFileSync} from 'node:fs';
import {V,cos,sin,TAU,DEG,cubic,clamp} from '../../src/core/motion.js';
import {mantle,flukePoint,hidePoint,dorsalPoint,Uat,Xat,section,eyeU,eyeV} from '../../src/creatures/anatomy.js';
import {wingJoint,backJoint,tailJoint} from '../../src/creatures/skeleton.js';
import {sampler} from './observatory.mjs';
const {skimming}=await import('../../src/shots/companionship.js');
const {frame}=await import('../../src/core/frame.js');
const {SKIM,WELL}=await import('../../src/shots/currentRider.js');
const s=sampler();
const out=[];
const hz=96,first=60,last=69.5;
const refs=[],rows=[];
for(let i=0;i<42;i++){
  const u=.003+.928*(1-Math.pow(1-(i+.5)/42,1.081));
  const [high,mid,low,width]=section(u);
  const p=V(Xat(u),(high+low)*.5,0);
  const r=Math.max((high-low)*.501,width);
  const extra=.064+.101*cubic(.242,.078,u)+.072*cubic(.573,.891,u);
  refs.push({a:p,b:p,r:r+extra,j:backJoint(u),kind:0});
}
for(const side of [-1,1]){
  for(const queue of [false,true]){
    const shape=queue?flukePoint:mantle,n=queue?17:29;
    const joint=queue?tailJoint:wingJoint;
    for(let i=0;i<n;i++){
      const u=(i+.5)/n,a=shape(u,0,side),b=shape(u,.5,side);
      const x=shape(u,.25,side),y=shape(u,.75,side);
      const r=Math.hypot(.5*x.distanceTo(y),queue?.106:.119)+.038;
      refs.push({a,b,r,j:joint(u,side),kind:queue?2:1});
    }
  }
}
for(let i=0;i<6;i++){
  const u=(i+.5)/6,a=dorsalPoint(u,0),b=dorsalPoint(u,.5);
  refs.push({a,b,r:.171,j:backJoint(Uat(a.x)),kind:3});
}
const f0=skimming(frame(SKIM)),f1=skimming(frame(WELL-.00001));
for(let h=0;h<=(last-first)*hz;h++){
  const t=first+h/hz;
  const pose=s.set(t);
  function deform(p,j){
    return s.rig.skinPoint(p,j).applyQuaternion(pose.rotation).add(pose.position);
  }
  const f=t<SKIM?f0:t>=WELL?f1:skimming(frame(t));
  const eye=f.eye.clone().sub(f.whale.position).add(pose.position);
  const facing=f.at.clone().sub(f.eye).normalize();
  const right=V().crossVectors(facing,f.up).normalize().applyAxisAngle(facing,-f.roll);
  const up=V().crossVectors(right,facing);
  const orbit=deform(hidePoint(eyeU,eyeV),backJoint(eyeU));
  const target=deform(hidePoint(.003,.25),backJoint(.003));
  out.push(...eye.toArray(),...orbit.toArray(),...target.toArray());
  rows.push([t,...eye.toArray(),...facing.toArray(),...right.toArray(),...up.toArray(),Math.tan(.5*f.fov*DEG),...orbit.toArray(),...pose.position.toArray()].join(' '));
  for(const {a,b,r,j} of refs){
    const p=deform(a,j);
    const q=a===b?p:deform(b,j);
    out.push(...p.toArray(),...q.toArray(),r);
  }
}
const prefix=process.argv[2]||'qa/tmp/stream/shoal';
const head=Buffer.from(new Int32Array([rows.length,hz,first,refs.length]).buffer);
writeFileSync(prefix+'.stage',Buffer.concat([head,Buffer.from(new Float32Array(out).buffer)]));
writeFileSync(prefix+'.view',rows.join('\n'));
console.log(prefix,refs.length,'moving capsules ×',rows.length,'samples');
