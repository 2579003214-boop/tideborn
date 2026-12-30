import './geometry-hook.mjs';
import {Scene} from 'three';
import {V,DEG} from '../src/core/motion.js';
import {gate} from './migration.mjs';
import {WELL,CEILING} from '../src/shots/currentRider.js';
import {STILL} from '../src/shots/column.js';
import {hidePoint} from '../src/creatures/anatomy.js';
import {backJoint} from '../src/creatures/skeleton.js';
const {timeline}=await import('../src/shots/timeline.js');
const {Whale}=await import('../src/creatures/whale.js');

// Geometric frame limits are measured before post-process distortion. Disused
// vertices left by the sleeve cuts never participate in this measurement.
export function piercing(detail=.88,rate=60,stride=1){
  const whale=new Whale({scene:new Scene(),u:{}},null,detail);
  const g=whale.body.geometry,p=g.attributes.position,r=g.attributes.rig;
  const indices=Array.from(new Set(g.index.array));
  let top=2,bottom=-1,near=1e3,high=0,low=0,approach=0;
  let left=1,right=0,clearance=1e3,water=1e3;
  let camera=0,samples=0,previous,entry,tipShift;
  const point=V(),q=V();
  for(const [a,b] of [[WELL,CEILING],[CEILING,STILL]]){
    const count=Math.ceil((b-a)*rate);
    for(let i=0;i<=count;i++){
      const t=a+(b-a-.00001)*i/count;
      const f=timeline(t);
      whale.update(f);
      if(f.track)f.track(f,{whale});
      const tip=gate(f,whale.point(hidePoint(.003,.24),backJoint(.003)));
      if(i===count&&a===WELL)entry=tip;
      if(i===0&&a===CEILING)tipShift=Math.hypot(2.32*(entry[0]-tip[0]),entry[1]-tip[1]);
      clearance=Math.min(clearance,f.surface-f.eye.y);
      const w=f.at.clone().sub(f.eye).normalize();
      const x=V().crossVectors(w,f.up).normalize().applyAxisAngle(w,-f.roll);
      const y=V().crossVectors(x,w);
      const scale=.5/Math.tan(.5*f.fov*DEG);
      if(i)camera=Math.max(camera,previous.distanceTo(f.eye)*count/(b-a));
      previous=f.eye;
      for(let j=i%stride;j<indices.length;j+=stride){
        const k=indices[j];
        whale.point(q.fromBufferAttribute(p,k),r.getX(k),point);
        water=Math.min(water,f.surface-point.y);
        point.sub(f.eye);
        const d=point.lengthSq();
        if(d<near*near){near=Math.sqrt(d);approach=t;}
        samples++;
        if(a!==WELL)continue;
        const z=point.dot(w);
        const v=.5-point.dot(y)*scale/z;
        const h=.5+point.dot(x)*scale/(2.32*z);
        if(v<top){top=v;high=t;}
        if(v>bottom){bottom=v;low=t;}
        left=Math.min(left,h);right=Math.max(right,h);
      }
    }
  }
  return {top,bottom,high,low,left,right,near,approach,water,clearance,camera,tipShift,samples};
}
if(import.meta.main)console.log(piercing(...process.argv.slice(2).map(Number)));
