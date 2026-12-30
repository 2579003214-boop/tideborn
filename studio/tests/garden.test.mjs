import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {travelCheck,gate} from '../tools/migration.mjs';
import {V,TAU} from '../src/core/motion.js';
import {drift,swim,exumbrella} from '../src/creatures/colony.js';
import {timeline} from '../src/shots/timeline.js';

test('The near encounter clears both moving bells and the camera',()=>{
  const r=travelCheck();
  assert.ok(r.nearEye>2.6);
  assert.ok(r.smallest>.03&&r.smallest<.049);
  assert.equal(r.close.length,2);
  assert.ok(r.close[0][1]<.059 && r.close[1][1]<.044);
  assert.ok(r.minmax[0]>.45&&r.minmax[1]>.4&&r.minmax[2]<.71&&r.minmax[3]<.75);
});
test('The luminous centre survives the change of focal scale',()=>{
  const probe=t=>{
    const f=timeline(t),[x,y,z,h]=gate(f,V().copy(f.ember));
    return {x,y,r:f.ember.w/h};
  };
  const a=probe(22.69999),b=probe(22.7);
  assert.ok(Math.hypot(a.x-b.x,a.y-b.y)<.016);
  assert.ok(Math.abs(a.r/b.r-1)<.008);
});
test('Pulses roll in from the edge without tearing the bell',()=>{
  assert.equal(drift.length,195);
  for(const a of drift){
    assert.ok([0,1,2,3].includes(a.level));
    for(let j=0;j<16;j++){
      const t=a.base+a.period*j/16;
      const {p,q}=swim(a,t);
      assert.ok(Math.abs(q.lengthSq()-1)<1.e-7);
      const next=swim(a,t+.011);
      assert.ok(next.p.y>p.y && next.p.distanceTo(p)<.018);
      assert.ok(q.angleTo(next.q)<.02);
    }
  }
  for(const a of drift.slice(0,2)){
    let narrow=2,wide=0;
    for(let j=0;j<=64;j++){
      const t=a.base+a.period*j/64;
      for(let k=0;k<16;k++){
        const angle=TAU*k/16;
        let length=0,maxWidth=0;
        let last=exumbrella(a,t,angle,0);
        const high=last.y;
        for(let i=1;i<=52;i++){
          const p=exumbrella(a,t,angle,i/52);
          length+=last.distanceTo(p);
          last=p;maxWidth=Math.max(maxWidth,Math.hypot(p.x,p.z));
        }
        narrow=Math.min(narrow,maxWidth);wide=Math.max(wide,maxWidth);
        assert.ok(length>1.35&&length<1.57);
        assert.ok(high-last.y>.8&&high-last.y<1.1);
        const b=exumbrella(a,t,angle+TAU,1);
        assert.ok(b.distanceTo(last)<1.e-7);
      }
    }
    assert.ok(narrow<.74&&narrow>.67&&wide<1.06&&wide>1.01);
  }
});
