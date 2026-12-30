import {test} from 'node:test';
import '../tools/geometry-hook.mjs';
import {strict as assert} from 'node:assert';
import {V} from '../src/core/motion.js';
import {DIVE} from '../src/shots/impact.js';
import {plunge,GARDEN} from '../src/shots/plunge.js';
import {frame} from '../src/core/frame.js';
const {Plume}=await import('../src/sea/entrainment.js');
const cloud=new Plume();
test('Variable-rate air trajectories stay finite and replay without drift',()=>{
  assert.ok(cloud.n>=17000);
  const {times,p,bead}=cloud;
  for(let j=1;j<times.length;j++)assert.ok(times[j]>times[j-1]);
  for(let j=0;j<p.length;j++)if(!Number.isFinite(p[j])||p[j]<-12||p[j]>2)assert.fail('track '+j);
  for(let j=4;j<bead.length;j+=4){
    if(bead[j+1]<bead[j-3]||bead[j+3]<bead[j-1]||bead[j+2]<=0)assert.fail('order '+j);
  }
  function check(s){
    let total=0,r=0,y=0;
    cloud.draw({place(x,z,w,radius,id,age){
      total++;r+=radius;y+=Math.hypot(x,z,w)*radius;
    }},s);
    return [total,r,y];
  }
  const mid=check(1.88);
  assert.ok(check(4.345)[0]>13000);
  assert.ok(check(0)[0]>4000);
  assert.deepEqual(check(1.88),mid);
});
test('The lens travels through the moving vortex and keeps the seed in frame',()=>{
  let above=false,below=false,near=10,rollMax=0,up=0;
  let prev=null;
  for(let i=0;i<=800;i++){
    const s=(GARDEN-DIVE)*i/800,t=s+DIVE;
    const f=plunge(frame(t),s),dir=f.at.clone().sub(f.eye).normalize();
    const v=V().copy(f.ember).sub(f.eye);
    const z=v.dot(dir);
    assert.ok(z>f.near+.41 && f.eye.y<0);
    assert.ok(f.up.clone().cross(dir).length()>.957);
    assert.ok(v.addScaledVector(dir,-z).length()<z*Math.tan(f.fov*Math.PI/360)*.673);
    if(prev)rollMax=Math.max(rollMax,dir.angleTo(prev));
    prev=dir;
    if(s<.55){
      const p=cloud.strand(s,0);
      above||=p.y<f.eye.y;
      below||=p.y>f.eye.y;
      for(let k=0;k<128;k++)near=Math.min(near,cloud.strand(s,k/128,p).distanceTo(f.eye));
      assert.ok(cloud.strand(s,0).distanceTo(cloud.strand(s,1))<1.e-8);
    }
    up=Math.max(up,dir.y);
  }
  assert.ok(above&&below&&up>.796&&rollMax<.027&&near>.078);
});
test('Refocused camera avoids a large air disc on the optical axis',()=>{
  let largest=0;
  for(let i=0;i<111;i++){
    const s=.152+i/210;
    const f=plunge(frame(DIVE+s),s);
    const axis=V().copy(f.ember).sub(f.eye).normalize(),dir=V();
    cloud.draw({place(x,y,z,r){
      r*=f.bubbles.volume;
      dir.set(x,y,z).sub(f.eye);
      const k=dir.dot(axis);
      if(k<r*4+f.near||k>.45)return;
      const h=dir.addScaledVector(axis,-k).length();
      if(h<r+.011*k)largest=Math.max(largest,r/k);
    }},s);
  }
  assert.ok(largest<.03);
});
