import '../../tools/geometry-hook.mjs';
import {writeFileSync} from 'node:fs';
import {V,DEG} from '../../src/core/motion.js';
import {frame} from '../../src/core/frame.js';
const {corridor,schoolEye,silverSeed}=await import('../../src/shots/current.js');
const {silver}=await import('../../src/shots/current.js');
const {CURRENT}=await import('../../src/shots/garden.js');
const rows=[];
for(let i=-800;i<=2000;i++){
  let u=i/100;
  const [x,y,t,r]=corridor(u);
  rows.push([x,y,t,r].join(' '));
}
for(let i=-100;i<=500;i++)rows.push([...silverSeed(CURRENT+i/100).toArray(),...schoolEye(i/100).toArray()].join(' '));
writeFileSync(process.argv[2],rows.join('\n')+'\n');
const c=[];
for(let i=-6;i<=114;i++){
  let t=i/24;
  const f=silver(frame(CURRENT+t),t);
  const w=f.at.clone().sub(f.eye).normalize();
  const u=V().crossVectors(w,f.up).normalize().applyAxisAngle(w,-f.roll);
  const v=V().crossVectors(u,w);
  c.push([t,...f.eye.toArray(),...w.toArray(),...u.toArray(),...v.toArray(),
    Math.tan(f.fov*.5*DEG),...f.ember.toArray()].join(' '));
}
writeFileSync(process.argv[2]+'.view',c.join('\n')+'\n');
