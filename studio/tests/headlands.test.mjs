import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {flightCheck} from '../tools/survey.mjs';
import {prng,V,X,Y,TAU} from '../src/core/motion.js';
import {distancePass} from '../src/land/soundings.js';
import {ternMesh} from '../src/creatures/ternShape.js';
const {birdOrientation}=await import('../src/creatures/tern.js');
const {rocks}=await import('../src/land/geology.js');
const {fallingStar,nightShot}=await import('../src/shots/dawn.js');
const {frame}=await import('../src/core/frame.js');

test('The tidal distance field matches Euclidean distance including across scan-line boundaries',()=>{
  const w=29,h=19;
  const a=new Float32Array(w*h).fill(1.e6);
  const rng=prng(38239);
  const sites=Array.from({length:10},()=>[rng.int(0,w-1),rng.int(0,h-1)]);
  for(const [x,y] of sites)a[y*w+x]=0;
  const direct=distancePass(distancePass(a,w,h),h,w);
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    const d=Math.min(...sites.map(([x,y])=>(x-i)**2+(y-j)**2));
    assert.equal(direct[j*w+i],d);
  }
});
test('Every cliff has two coherent topology levels with bounded UV-free attributes',()=>{
  for(const [name,pair] of Object.entries(rocks())){
    assert.equal(pair.length,2);
    assert.ok(pair[1].index.count<pair[0].index.count);
    for(const g of pair){
      const {normal,position,aWeathering}=g.attributes;
      assert.equal(normal.count,position.count);
      assert.equal(aWeathering.count,position.count);
      for(const j of g.index.array)assert.ok(j<position.count,name+' index outside position buffer');
      const q=V();
      for(let i=0;i<position.count;i++){
        assert.ok(Math.abs(q.fromBufferAttribute(normal,i).lengthSq()-1)<.0003);
      }
      assert.ok(g.boundingSphere.radius>37 && g.boundingSphere.radius<156);
    }
  }
});
for(const [name,day] of [['night',0],['morning',1]]){
  test(name+' flock has clearance from shore, water and its neighbours at 100 Hz',()=>{
    const f=nightShot(frame(0),0,day);
    const survey=flightCheck(name,f.terns.scale);
    assert.ok(survey.floor>.6);
    assert.equal(survey.land.length,0);
    assert.ok(survey.closest>1.08,JSON.stringify(survey.nearby));
  });
}
test('Tern orientation matches its velocity with each detail level using the same shoulder and span',()=>{
  for(const v of [V(1,.34,.179),V(0,-1,0),V(.06,1,.02),V(-1,.229,-.581)]){
    for(const bank of [-.84,0,.936]){
      const q=birdOrientation(v,bank);
      assert.ok(X.clone().applyQuaternion(q).dot(v.clone().normalize())>.999999);
    }
  }
  for(const level of [0,1,2]){
    const g=ternMesh(level);
    g.computeBoundingBox();
    const {min,max}=g.boundingBox;
    assert.ok(Math.abs(max.z+min.z)<.001);
    assert.ok(Math.abs(max.z-.69)<.002);
    assert.ok(min.x<-.34 && max.x>.26);
  }
});
test('The spark clears the shore and never touches water before the macro cut',()=>{
  let prev=fallingStar(1.82);
  for(let i=183;i<=654;i++){
    const p=fallingStar(i/100);
    assert.ok(p.y-p.w>1.43);
    assert.ok(p.distanceTo(prev)<.449);
    prev=p;
  }
});
