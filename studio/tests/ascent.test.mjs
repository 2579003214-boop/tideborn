import test from 'node:test';
import assert from 'node:assert/strict';
import '../tools/geometry-hook.mjs';
import {Scene} from 'three';
import {V} from '../src/core/motion.js';
import {gate} from '../tools/migration.mjs';
import {sampler} from '../sim/stream/observatory.mjs';
const {timeline}=await import('../src/shots/timeline.js');
const {Whale}=await import('../src/creatures/whale.js');
const {Vortices}=await import('../src/sea/vortices.js');
const {piercing}=await import('../tools/pierce.mjs');
const {WATERLINE,OPEN,SKIM,SWEEP}=await import('../src/shots/currentRider.js');
const {wingPoint}=await import('../src/creatures/anatomy.js');
const {wingJoint}=await import('../src/creatures/skeleton.js');
const whale=new Whale({scene:new Scene(),u:{}},null,.22);
function prepare(t){
  const f=timeline(t);
  whale.update(f);
  if(f.track)f.track(f,{whale});
  return f;
}
test('The silhouette fits until the overhead cut and never hits the camera',()=>{
  const a=piercing(.235,17,4);
  assert.ok(a.top>.085&&a.bottom<.931&&a.left>.17&&a.right<.72,JSON.stringify(a));
  assert.ok(a.near>.87&&a.water>2.1&&a.tipShift<.074,JSON.stringify(a));
});
test('Approach bubbles resume identically after a backward jump',()=>{
  function sample(t){
    const f=prepare(t),cells=[];
    f.bubbles.extras({place:(x,y,z,r,s,age,a)=>{
      if(a>.001)cells.push([x,y,z,r,s,age,a]);
    }});
    return cells;
  }
  const a=sample(75.342);
  assert.ok(a.length>420&&a.length<2023);
  sample(77.381);
  assert.deepEqual(sample(75.342),a);
});
test('Cut from silver fish to the ravine matches the leading light and 238 ms of trail',()=>{
  const boundary=32.109;
  const a=prepare(boundary-.00001),b=prepare(boundary);
  for(const age of [0,.065,.126,.238]){
    const project=f=>gate(f,f.seed.path(f.time-age));
    const [x,y]=project(a),[u,v]=project(b);
    assert.ok(Math.hypot(2.32*(x-u),y-v)<.012,'disconnected seed at age '+age);
  }
});
test('Ravine descent enters the iris take with a continuous camera',()=>{
  const a=prepare(37.62-1e-6),b=prepare(37.62);
  assert.ok(a.eye.distanceTo(b.eye)<.00001);
  assert.ok(a.at.distanceTo(b.at)<.00001);
  assert.ok(Math.abs(a.fov-b.fov)<.001);
});
test('The starboard fin stays legible through the whole broadside',()=>{
  let minimum=Infinity;
  for(let i=0;i<284;i++){
    const t=SWEEP+i*(SKIM-.001-SWEEP)/283;
    const f=prepare(t);
    const project=u=>gate(f,whale.point(wingPoint(u,.25,1),wingJoint(u,1)));
    const a=project(.1),b=project(.98);
    minimum=Math.min(minimum,Math.hypot(2.32*(b[0]-a[0]),b[1]-a[1]));
  }
  assert.ok(minimum>.218,'edge-on fin '+minimum);
});
test('Seven attachment stations coincide at both skeleton handovers',()=>{
  const probe=sampler();
  for(const t of [OPEN,73]){
    probe.set(t-1.e-6);
    const p=Array.from({length:7},(_,i)=>probe.station(i).edge);
    probe.set(t);
    for(let i=0;i<7;i++)assert.ok(p[i].distanceTo(probe.station(i).edge)<.00001);
  }
});
test('Circulation cache follows live geometry and accepts local or world coordinates',()=>{
  const probe=sampler(),wake=new Vortices(),{k,m}=wake.field;
  assert.equal(m,7);
  assert.equal(k,61);
  const first=OPEN,frequency=48;
  const rim=V();
  let greatest=0;
  for(let i=0;i<=(77.63-first)*frequency;i++){
    const t=first+i/frequency;
    const offset=i%2?WATERLINE:V();
    probe.set(t);
    wake.update(t,offset);
    for(let j=0;j<m;j++){
      const p=rim.fromArray(wake.lines,j*12*k).add(offset);
      greatest=Math.max(greatest,p.distanceTo(probe.station(j).edge));
    }
  }
  assert.ok(greatest<.00153,'separation in meters '+greatest);
});
test('Vortex frames stay orthonormal and independent of seek order',()=>{
  const wake=new Vortices(),{k,m}=wake.field;
  wake.update(60.1227);
  const a=wake.lines.slice();
  wake.update(70.7);
  wake.update(60.1227);
  assert.deepEqual(wake.lines,a);
  for(let i=0;i<m;i++)for(let j=0;j<k;j++){
    const o=i*12*k+j*4;
    const side=V().fromArray(a,o+4*k),up=V().fromArray(a,o+8*k);
    assert.ok(Math.abs(side.dot(up))<1.e-5);
    assert.ok(Math.abs(side.length()-1)<1.e-5);
    assert.ok(Math.abs(up.length()-1)<1.e-5);
  }
});
