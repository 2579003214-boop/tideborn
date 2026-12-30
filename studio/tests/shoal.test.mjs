import {strict as assert} from 'node:assert';
import {test} from 'node:test';
import {checkSchool} from '../tools/silver-archive.mjs';
import {pilchard} from '../src/creatures/pilchard.js';
import {gate} from '../tools/migration.mjs';
import {timeline} from '../src/shots/timeline.js';
import {V} from '../src/core/motion.js';
test('The shoal leaves a curved gap for the lens and the seed',()=>{
  const report=checkSchool(24);
  assert.ok(report.total>1200000);
  assert.ok(report.minGap>.522 && report.minEye>.42 && report.minLight>.53);
  assert.ok(report.maxAngle<.812 && report.error<1.e-7);
  assert.ok(report.minShade>.171&&report.minShade<.226 && report.maxShade<1.000001 && report.maxShade>.92);
});
test('All four fish models have finite normals and a forked tail',()=>{
  for(let i=0;i<4;i++){
    const g=pilchard(i),p=g.attributes.position,n=g.attributes.normal;
    let bottom=false,top=false;
    for(let j=0;j<p.count;j++){
      const r=Math.hypot(n.getX(j),n.getY(j),n.getZ(j));
      assert.ok(Math.abs(r-1)<.0001);
      if(p.getX(j)<-.481){
        if(p.getY(j)<-.09)bottom=true;
        if(p.getY(j)>.09)top=true;
      }
    }
    assert.ok(top&&bottom);
    for(const v of g.index.array)assert.ok(v>=0&&v<p.count);
  }
});
test('The handoff from the jellyfish is continuous in scale and framing',()=>{
  const point=t=>{
    const f=timeline(t);
    const [x,y,,h]=gate(f,V().copy(f.ember));
    return {x,y,r:f.ember.w/h};
  };
  const l=point(27.54999),r=point(27.55);
  assert.ok(Math.hypot(l.x-r.x,l.y-r.y)<.022);
  assert.ok(Math.abs(l.r/r.r-1)<.01);
});
