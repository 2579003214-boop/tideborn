import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {stability,jetClearance} from '../tools/meridianAudit.mjs';
import {frame} from '../src/core/frame.js';
import {impact,physicalTime,tipOfJet,DIVE} from '../src/shots/impact.js';
import {CONTACT,RADIUS,POOL,IMPACT} from '../src/shots/dewdrop.js';
import {frieze} from '../src/sea/instability.js';
import {TAU} from '../src/core/motion.js';
const {Meridian}=await import('../src/sea/meridian.js');

test('The entire floating-point and quantized profile remains continuous, including the jet tip',()=>{
  const s=stability();
  assert.ok(s.hi>5.01&&s.hi<5.03);
  assert.ok(s.low>-2.64&&s.low<-2.606);
  assert.ok(s.step>.001&&s.maxstep<.039);
  assert.ok(s.maxNormError<2e-6);
  assert.ok(s.jump<.173&&s.axisJerk<.025);
  assert.ok(Math.max(s.volume-s.volmin,s.volmax-s.volume)<.017);
  assert.ok(Math.abs(s.volume-s.volumeMean)<.00064);
});
test('The camera tracks the physical jet without crossing the near clipping plane',()=>{
  const s=jetClearance();
  assert.ok(s.minD>.048&&s.minDepth>.0045);
  assert.ok(s.most>88&&s.most<396);
  const section=new Meridian(),line=new Float32Array(section.n*4);
  let last=-1;
  for(let i=0;i<=1200;i++){
    const t=CONTACT+(DIVE-CONTACT)*i/1200;
    const f=impact(frame(t),t-POOL);
    assert.ok(f.crown.time>last&&f.crown.time<=section.end);
    last=f.crown.time;
    assert.ok(f.eye.distanceTo(f.at)>.121);
    assert.ok(f.focus>f.near*5);
    assert.ok(f.sea.cutout<f.sea.pool.z);
    assert.ok(f.sea.cutout<section.rad*RADIUS);
    if(t>17.86){
      const tip=tipOfJet(last);
      section.trace(last,line);
      assert.ok(Math.abs(tip.y-line[1])<.012);
      assert.ok(tip.multiplyScalar(RADIUS).add(IMPACT).distanceTo(f.eye)>5*f.near);
    }
  }
});
test('The incoming drop, light and surface share a contact point and sync marker',()=>{
  const a=impact(frame(CONTACT-.00001),CONTACT-POOL-.00001);
  const b=impact(frame(CONTACT),CONTACT-POOL);
  const y=a.dew.center.y-a.dew.radius*a.dew.stretch;
  assert.ok(Math.abs(y)<.0004);
  assert.ok(Math.abs(a.ember.y-b.ember.y)<.0002);
  assert.ok(a.eye.distanceTo(b.eye)<.0001);
  assert.equal(a.crown,undefined);
  assert.ok(b.crown);
  assert.ok(Math.abs(physicalTime(0)-3.51*4/251)<1.e-6);
  assert.equal(Math.round(CONTACT*48000),Math.round((14.03+.133)*48000));
});
test('Radial instabilities close at two pi and cannot invert the sheet',()=>{
  for(let s=0;s<3.48;s+=.053){
    const c=frieze(0,s),d=frieze(TAU,s);
    for(let j=0;j<4;j++)assert.ok(Math.abs(c[j]-d[j])<1.e-8);
    for(let a=0;a<TAU;a+=.017)assert.ok(1+frieze(a,s)[1]>.53);
  }
});
test('Seeking the liquid surface is independent of previous section order',()=>{
  const s=new Meridian();
  const a=new Float32Array(s.n*4),b=new Float32Array(s.n*4);
  for(const u of [.07,1.765,3.478,.377,2.957]){
    s.trace(u,a);
    s.trace(1.238,b);
    s.trace(u,b);
    assert.deepEqual(a,b);
  }
});
