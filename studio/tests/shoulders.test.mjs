import test from 'node:test';
import assert from 'node:assert/strict';
import {whaleMesh} from '../src/creatures/whaleMesh.js';
import {study} from '../tools/shoulders.mjs';
import {V} from '../src/core/motion.js';

for(const d of [.165,.38,.71,.88,1])test('Shoulder and tail boundaries at detail '+d,()=>{
  const g=whaleMesh(d);
  const {position:p,normal:n,rig:r,uv:u}=g.attributes;
  const {seams,stocks}=g.userData;
  const a=g.index.array;
  const count=seams[0].start;
  const A=V(),B=V();
  for(const {ring,start,span,around} of [...seams,...stocks]){
    // Two UV charts, one deformed position and normal on the muscle seam.
    for(let j=0;j<=around;j++){
      const i=ring[j%around],k=start+(span+1)*j;
      assert.equal(A.fromBufferAttribute(p,i).distanceTo(B.fromBufferAttribute(p,k)),0);
      assert.equal(A.fromBufferAttribute(n,i).distanceTo(B.fromBufferAttribute(n,k)),0);
      assert.equal(r.getX(i),r.getX(k));
      assert.ok(Math.abs(u.getY(i)-r.getZ(k))<1e-6);
    }
  }
  let min=Infinity;
  for(let k=0;k<a.length&&a[k]<count;k+=3){
    const i=a[k],j=a[k+1],l=a[k+2];
    const signed=(u.getX(j)-u.getX(i))*(u.getY(l)-u.getY(i))
      -(u.getX(l)-u.getX(i))*(u.getY(j)-u.getY(i));
    min=Math.min(min,signed);
  }
  assert.ok(min>1e-9,'folding or collapsed shoulder: '+min);
});
test('Pectoral skin deforms without an armpit pinch on the last stroke',()=>{
  const r=study(whaleMesh(.5),73.148,80.218,21);
  assert.ok(r.cosine>.55,JSON.stringify(r));
  assert.ok(r.area>.266&&r.stretch<1.64,JSON.stringify(r));
});
test('The caudal keel stays joined through the high-amplitude beats',()=>{
  const r=study(whaleMesh(.63),66.89,83.892,24,-1,2);
  assert.ok(r.cosine>.8&&r.area>.73&&r.stretch<1.42,JSON.stringify(r));
});
