import assert from 'node:assert/strict';
import test from 'node:test';
import {PerspectiveCamera,BufferAttribute} from 'three';
import {OtherWing,exposureEnd} from '../src/fx/shutter.js';
import {placeCamera} from '../src/core/gpu.js';
import {Formation} from '../src/creatures/current.js';
import {flyFree} from '../src/creatures/ascension.js';
import escort from '../src/assets/escort.bin';
import {timeline} from '../src/shots/timeline.js';
import {gate} from '../tools/migration.mjs';
import {V} from '../src/core/motion.js';

test('A finite exposure never samples across an edit',()=>{
  for(const [start,end] of [[27.55,32.109],[61.229,66.89],[91.891,95.782],[95.782,99.12]]){
    for(let i=0;i<=420;i++){
      const t=start+(end-start-.000001)*i/420;
      const f=timeline(t),other=exposureEnd(f);
      assert.ok(other,t);
      assert.equal(other.shot,f.shot);
      assert.ok(Math.abs(Math.abs(t-other.time)-f.shutter)<1.e-11);
      assert.ok(f.shutter>0&&f.shutter<.012);
    }
  }
  for(const t of [2,10,25,33,50,60,69,85,90,107.8,115])assert.equal(exposureEnd(timeline(t)),null);
});
test('The articulated shutter shares the shooting gate including roll',()=>{
  const camera=new PerspectiveCamera(33,2.32);
  for(const t of [27.629,28.942,31.753,61.232,62.371,65.73,93.69,95.6,97.4]){
    const f=exposureEnd(timeline(t));
    placeCamera(camera,f);
    for(const d of [[0,0,.2],[.2,-.07,.074],[-.743,-.6,.144]]){
      const p=V(...d).add(f.at),[x,y]=gate(f,p);
      const q=p.clone().project(camera);
      assert.ok(Math.abs((1+q.x)*.5-x)<1e-6);
      assert.ok(Math.abs((1-q.y)*.5-y)<1e-6);
    }
  }
});

const slot=(ids)=>{
  const n=ids.length,attr=()=>new BufferAttribute(new Float32Array(4*n),4);
  return {ids,count:n,points:attr(),rotations:attr(),gestures:attr(),seen:new Set(),same(i){this.seen.add(i);}};
};
function close(a,b){
  assert.ok(a.every((v,i)=>Number.isFinite(v)&&Math.abs(v-b[i])<.000016),a+' / '+b);
}
function compare(set,i,values){
  const cursor=i*4;
  for(const [attr,offset] of [[set.points,0],[set.rotations,4],[set.gestures,8]])
    close(attr.array.subarray(cursor,cursor+4),values.slice(offset,offset+4));
}
test('The alternative shutter pose follows fish identity across LOD changes',()=>{
  for(const [school,at] of [[new Formation(),[1.859,4.473,.587,2.766]],[new Formation(escort,V(48,12,0)),[61.366,65.384,63.056]]]){
    const ids=[-1,...Array.from({length:124},(_,i)=>(i*103+813)%school.count)];
    const calls=new Map();
    const slots=[slot(ids.slice(0,33)),slot(ids.slice(33).reverse())];
    const expected={stage:{u:{uSun:{value:V(.18,.793,-.29)}}},pick(){return this;},
      write(...args){calls.set(args.at(-1),args.slice(0,12));}};
    for(const t of at){
      school.atClose(t,slots);
      school.swim(expected,t);
      for(const group of slots)for(let i=0;i<group.count;i++){
        const id=group.ids[i];
        if(id<0)assert.ok(group.seen.has(i));else compare(group,i,calls.get(id));
      }
    }
  }
});

function placements(f){
  const result=new Map();
  const group={put(p,q,size,phase,power,trim,roll,light,dark,id){
    result.set(id,[...p,size,...q,phase,power,trim,roll]);
  }};
  flyFree(f,{hero:group,near:group,far:group});
  return result;
}
test('Closing wing positions match the articulated bird even at birth and in reverse',()=>{
  const rig=new OtherWing(1100);
  let tested=0;
  for(const t of [95.778,93.611,92.346,94.681,97.71,99.119,95.536,92.843]){
    const f=timeline(t),end=exposureEnd(f);
    const start=placements(f),expected=placements(end);
    const ids=Array.from(start.keys()).reverse(),middle=Math.floor(ids.length*.58);
    const rows=[slot(ids.slice(middle)),slot(ids.slice(0,middle))];
    rig.sample(end,rows);
    for(const group of rows)for(let i=0;i<group.count;i++){
      const value=expected.get(group.ids[i]);
      if(!value)assert.ok(group.seen.has(i));
      else {compare(group,i,value);tested++;}
    }
  }
  assert.ok(tested>4000);
});
