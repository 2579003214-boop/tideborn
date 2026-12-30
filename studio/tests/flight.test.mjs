import test from 'node:test';
import assert from 'node:assert/strict';
import {V,Q} from '../src/core/motion.js';
import {timeline} from '../src/shots/timeline.js';
import {flyFree,migration} from '../src/creatures/ascension.js';
import {gate} from '../tools/migration.mjs';
import {TOUCH,ternFlight} from '../src/shots/homeward.js';
import {WingRig,wingTip,bindPlumes} from '../src/creatures/coastbird/armature.js';
import {plumage,tract} from '../src/creatures/coastbird/plumage.js';
import {SLIP,TOUCHDOWN} from '../src/shots/residue.js';
import {physicalTime,flight} from '../src/shots/flight.js';

test('Physical time through the waterline is monotonic and does not split at the cut',()=>{
  let t0=null,p=V(),v=V(),last=V(),peak=0;
  for(let i=0;i<=19*180;i++){
    const t=73+i/180,tau=physicalTime(t),w=flight(tau);
    if(i>0){
      assert.ok(tau>t0&&tau-t0<.006);
      v.subVectors(w.position,p).multiplyScalar(180);
      if(i>1)peak=Math.max(peak,last.distanceTo(v));
      last.copy(v);
    }
    assert.ok(Math.abs(1-w.rotation.length())<1e-6);
    p.copy(w.position);t0=tau;
  }
  assert.ok(peak<.15,peak);
});
test('Departing terns avoid the lens, stay inside LOD capacities and transport their attitude',()=>{
  const path=migration();
  assert.equal(path.count,1048);
  assert.equal(path.rate,30);
  assert.ok(path.cards.every(Number.isFinite)&&path.track.every(Number.isFinite));
  const before=Array.from({length:path.count},()=>Q());
  const seen=new Int32Array(path.count);
  let total=0,maxRoll=0,minEye=Infinity,bad=false,live=0;
  let j=0,n=[0,0,0],peak=n.slice(),eye=null;
  const rack=band=>({put(p,r,size,wing,strength,trim,roll,glow,dark,i){
    if(!Number.isFinite(p.lengthSq()+size+wing+strength+trim+roll+glow+dark+r.lengthSq())
        ||Math.abs(r.lengthSq()-1)>.00001||size<=0||seen[i]===j)bad=true;
    if(seen[i]===j-1&&j>1)maxRoll=Math.max(maxRoll,r.angleTo(before[i]));
    before[i].copy(r);seen[i]=j;
    if(size>.027)minEye=Math.min(minEye,p.distanceTo(eye));
    n[band]++;total++;
  }});
  const group={hero:rack(0),near:rack(1),far:rack(2)};
  for(j=1;j<=867;j++){
    const f=timeline(91.891+j/120);
    eye=f.eye;n.fill(0);
    flyFree(f,group);
    const alive=n[0]+n[1]+n[2];
    assert.ok(alive>=live);
    live=alive;
    for(let k=0;k<3;k++)peak[k]=Math.max(peak[k],n[k]);
  }
  assert.ok(total>480000);
  assert.equal(bad,false);
  assert.ok(peak[0]<=16&&peak[1]<=171&&peak[2]<=1512);
  assert.equal(live,path.count);
  assert.ok(minEye>2.2,minEye);
  assert.ok(maxRoll<.133,maxRoll);
});
test('The same bird returns to the same point after an out-of-order seek',()=>{
  const path=migration();
  for(const id of [0,35,232,819,932,1047]){
    const t=3.158;
    const p=path.sample(id,t);
    const q=path.sample(id,t+.00001);
    path.sample(id,4.911);path.sample(id,.3791);
    assert.deepEqual(path.sample(id,t),p);
    assert.ok(p.distanceTo(q)<.00063);
  }
});
test('Only the longest primary of the filmed wing enters the water',()=>{
  const bird=bindPlumes(plumage());
  const {position,aFeather,aStation}=bird.attributes;
  const rig=new WingRig(),p=V(),h=V();
  const test=[];
  for(let i=0;i<position.count;i++)if(position.getZ(i)<-.57)test.push(i);
  let low=1,at=0,far=1,error=0;
  for(let j=-74;j<97;j++){
    const t=TOUCH+j/480;
    const w=ternFlight(t);
    rig.pose(w);
    const guide=wingTip(w);
    let height=2;
    for(const i of test){
      p.fromBufferAttribute(position,i);
      rig.world(w,p,aStation.getX(i),h);
      const leading=aFeather.getX(i)===tract.primary&&Math.abs(aFeather.getZ(i)-.9)<.001;
      if(!leading)far=Math.min(far,h.y);
      height=Math.min(height,h.y);
      if(h.y<low){low=h.y;at=t;}
    }
    error=Math.max(error,Math.abs(guide.y-height));
    const uv=gate(timeline(t),guide);
    assert.ok(uv[0]>.35&&uv[0]<.76&&uv[1]>.35&&uv[1]<.79);
  }
  assert.ok(low>-.00881&&low<-.00867,low);
  assert.ok(Math.abs(at-TOUCH)<.0031,at);
  assert.ok(far>.003,far);
  assert.ok(error<.000104,error);
});
test('The bead passes from flight to the final splash without a temporal crack',()=>{
  const a=timeline(SLIP-.000004).dew.center,b=timeline(SLIP+.000004).dew.center;
  assert.ok(a.distanceTo(b)<.000067,a.distanceTo(b));
  const air=timeline(TOUCHDOWN-.00001),contact=timeline(TOUCHDOWN+.00001);
  assert.ok(Math.abs(air.dew.center.x-contact.crown.origin.x)<.00001);
  assert.ok(Math.abs(air.dew.center.z-contact.crown.origin.z)<.00001);
  assert.ok(air.dew.radius>.012);
  assert.equal(contact.crown.hush,true);
});
