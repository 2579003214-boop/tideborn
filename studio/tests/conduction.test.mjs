import {test} from 'node:test';
import assert from 'node:assert/strict';
import {W,H,conduction,sensor,originOf} from '../tools/conduction.mjs';
import {drift,exumbrella} from '../src/creatures/colony.js';
import {TAU} from '../src/core/motion.js';
import light from '../src/assets/lumen.bin';
import {silk} from '../src/creatures/medusae.js';

function value(i,a){
  const start=4*i+2*(a.id-1);
  return (light[start]*256+light[start+1])/65535-.1;
}
test('The two light waves first see the actual off-axis bead at different positions on the bell',()=>{
  const [a,b]=drift.slice(0,2);
  for(const x of [a,b]){
    const o=originOf(x);
    assert.ok(sensor(x,o.s-.001).field<o.field);
    assert.ok(sensor(x,o.s+.001).field>o.field);
    assert.ok(o.gap>.075&&o.gap<.152);
    let earliest=0;
    for(let i=1;i<W*H;i++)if(value(i,x)<value(earliest,x))earliest=i;
    assert.ok(Math.abs(value(earliest,x)+x.answer-o.s)<.004);
    const azimuth=(earliest%W)*TAU/W;
    const radial=Math.floor(earliest/W)/(H-1);
    assert.ok(Math.abs(azimuth-o.angle)<.018&&Math.abs(radial-o.u)<.007);
    if(x===a)assert.ok(o.u>.47&&o.u<.52);
    else assert.ok(o.u>.68&&o.u<.76);
  }
});
test('The moving-surface solution converges, joins at its pole and agrees with its packaged material times',()=>{
  assert.equal(light.length,W*H*4);
  for(const a of drift.slice(0,2)){
    const {t,speed,residual}=conduction(a);
    assert.ok(residual.at(-1)<.00001);
    let maxDelta=0,maxSkew=0;
    for(let i=0;i<t.length;i++){
      maxDelta=Math.max(maxDelta,Math.abs(value(i,a)-t[i]));
      const y=Math.floor(i/W),x=i%W;
      if(!y){assert.equal(t[i],t[0]);continue;}
      const s=a.answer+t[i];
      const p=exumbrella(a,s,TAU*x/W,y/(H-1));
      for(const j of [y*W+(x+1)%W,i-W]){
        const q=exumbrella(a,s,TAU*(j%W)/W,Math.floor(j/W)/(H-1));
        const limit=p.distanceTo(q)*a.r/speed;
        maxSkew=Math.max(maxSkew,Math.abs(t[i]-t[j])-limit);
      }
    }
    assert.ok(maxSkew<.00024,maxSkew);
    assert.ok(maxDelta<=.51/65535);
    assert.ok(Math.max(...t)-Math.min(...t)>.465);
  }
});
test('The main jelly has four folded arms, four horseshoes and 112 marginal filaments',()=>{
  const g=silk(3),organ=g.attributes.aOrgan;
  const starts=[0,0,0];
  for(let i=0;i<organ.count;i++){
    if(g.attributes.uv.getX(i)===0&&g.attributes.uv.getY(i)===0)starts[organ.getX(i)]++;
  }
  assert.deepEqual(starts,[112,4,4]);
  assert.equal(organ.count,112*142*2+4*(18*234+107*13));
  const indices=g.index;
  for(let i=0;i<indices.count;i++)if(indices.getX(i)>=organ.count)assert.fail('Invalid organ triangle');
  g.dispose();
});
