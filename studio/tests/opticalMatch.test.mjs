import test from 'node:test';
import assert from 'node:assert/strict';
import {V} from '../src/core/motion.js';
import {timeline} from '../src/shots/timeline.js';
import {TOUCHDOWN as T} from '../src/shots/residue.js';
import {Meridian} from '../src/sea/meridian.js';
import {Reflections} from '../src/core/reflections.js';
import last from '../src/assets/hush.bin';

const dip=t=>[timeline(t-1.e-7),timeline(t+1.e-7)];
const err=(a,b)=>Math.max(...a.toArray().map((x,i)=>Math.abs(x-b.getComponent(i))));
const aim=f=>f.at.clone().sub(f.eye).normalize();
test('The plane reflection is allocated before any probe can bind the previous depth size',()=>{
  // Model the ordering of the renderer calls only. The rehearsal page also
  // checks FRAMEBUFFER_COMPLETE on the real device after context restore.
  let allocation;
  const stage={hdr:true,renderer:{initRenderTarget(t){
    assert.ok(t.depthTexture?.isDepthTexture);
    allocation=[t,t.width,t.height];
  }}};
  const mirror=new Reflections(stage),target=mirror.target;
  target.addEventListener('dispose',()=>{allocation=null;});
  for(const [x,y,q,w,h] of [[424,183,.785,168,72],[1394,601,1.067,794,342],
    [1056,455,.687,418,180],[1620,698,1.176,924,398],[672,290,.447,176,76]]){
    stage.size={x,y};stage.quality=q;
    for(const pass of [0,1]){
      if(pass)target.dispose();
      mirror.resize();
      assert.ok(allocation);
      assert.equal(allocation[0],target);
      assert.deepEqual(allocation.slice(1),[w,h]);
      assert.deepEqual(mirror.u.uMirror.value.toArray(),[w,h,0,1]);
      assert.equal(mirror.u.tMirrorDepth.value,target.depthTexture);
    }
  }
  target.dispose();
});
test('Shadow opacity reaches zero before the canyon or the wet primary can leave the light camera',()=>{
  for(const [begin,end] of [[37.16,37.58],[105.54,105.98]]){
    let prev=1;
    for(let k=0;k<=143;k++){
      const f=timeline(begin+(end-begin)*k/143);
      const w=f.shadowWeight??+f.shadow;
      assert.ok(w>=0&&w<=prev+1e-12&&prev-w<.018);
      assert.equal(!!f.shadow,w>0);
      prev=w;
    }
    assert.equal(prev,0);
  }
});
test('The camera, grade and light ray stay continuous through the last macro transfer',()=>{
  for(const t of [105.551,105.73,105.973,T]){
    const [a,b]=dip(t);
    assert.ok(a.eye.distanceTo(b.eye)<2.e-6);
    assert.ok(aim(a).distanceTo(aim(b))<1.e-6);
    assert.ok(err(a.optical,b.optical)<.000002);
    assert.ok(err(a.ember,b.ember)<.000002);
    assert.ok(err(a.dew.glass,b.dew.glass)<.000012);
    for(const k of ['near','aperture','fov','roll','focus','circle','exposure','contrast','bloom',
      'streak','threshold','vignette','power','grain','fade']){
      assert.ok(Math.abs(a[k]-b[k])<.00001,`${t} ${k} ${a[k]} vs ${b[k]}`);
    }
    for(const k of ['rough','reflection','center'])
      assert.ok(Math.abs(a.sea[k]-b.sea[k])<.000001,`${t} ${k}`);
  }
});
test('The moving feather pool and the bead pool hand over locally without sweeping a cutoff across the sea',()=>{
  const [a,b]=dip(105.551),[c,d]=dip(105.973);
  assert.ok(err(a.sea.pool,b.sea.shelter.pool)<.000002);
  assert.ok(err(c.sea.pool,d.sea.pool)<.000002);
  assert.ok(b.sea.shelter.weight>.999999&&c.shadowWeight>=0&&c.shadowWeight<.000001);
  assert.equal(c.sea.shelter?.weight??0,c.shadowWeight);
  assert.ok(!d.sea.shelter);
  assert.ok(b.sea.pool.z<b.sea.shelter.pool.z*.3);
  for(let t=105.552;t<105.972;t+=.004){
    const f=timeline(t);
    assert.ok(Math.abs(f.sea.shelter.weight-f.shadowWeight)<.000001);
    assert.ok(Math.abs(f.dew.center.x-f.sea.pool.x)<.000001);
    assert.ok(Math.abs(f.dew.center.z-f.sea.pool.y)<.000001);
  }
});
test('The sun inside the bead and its first measured cap are in one world position',()=>{
  const [a,b]=dip(T);
  const centre=f=>f.dew.center.clone().addScaledVector(V().fromArray(f.dew.heart.toArray()),f.dew.radius);
  assert.ok(centre(a).distanceTo(centre(b))<.00000013);
  for(const f of [a,b])assert.ok(centre(f).distanceTo(V().fromArray(f.ember.toArray()))<.00000013);
  const profile=new Meridian(last),line=new Float32Array(profile.n*4);
  profile.trace(b.crown.time,line);
  const sphereY=a.dew.center.y/a.dew.radius;
  assert.ok(Math.abs(line[1]-a.dew.stretch-sphereY)<.002);
  assert.ok(Math.abs(line[1]-1.04931-sphereY)<.000012);
  let widest=0,previous=1;
  for(let j=0;j<profile.n&&line[j*4+1]>.002;j++)widest=Math.max(widest,line[j*4]);
  assert.ok(Math.abs(widest-1/Math.sqrt(a.dew.stretch))<.006);
  for(let i=0;i<=960;i++){
    const c=timeline(T+i/3840).crown;
    const w=c.landing;
    assert.ok(w<=previous+1.e-12&&w>=0&&previous-w<.005);
    if(i<=330)assert.equal(w,1);
    previous=w;
  }
  assert.equal(previous,0);
});
