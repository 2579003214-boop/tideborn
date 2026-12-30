import '../../tools/geometry-hook.mjs';
import {openSync,writeSync,closeSync} from 'node:fs';
import {V,Q,clamp} from '../../src/core/motion.js';
import {gate} from '../../tools/migration.mjs';
import {timeline} from '../../src/shots/timeline.js';
const {flyFree,migration}=await import('../../src/creatures/ascension.js');
const out=process.argv[2]||'qa/tmp/flight/acted.f32';
const fps=Number(process.argv[3]||120);
const paths=migration();
const first=paths.chime,frames=Math.floor((99.12-first)*fps)+1;
const n=paths.count,stride=16;
const data=new Float32Array(n*stride),fd=openSync(out,'w');
const header=new Float32Array([n,frames,fps,first,stride,0,0,0]);
writeSync(fd,header);
let f,near=1e4,index,time,apparent=0,central=0,massive=0,span=0,closest,minimum=1;
let counts=[0,0,0],total=0;
const q0=Array.from({length:n},()=>Q()),age=new Uint8Array(n);
let peak={degrees:0};
const pitch=(level)=>({put(p,q,size,phase,strength,trim,bank,light,dark,i){
  const k=i*stride;
  p.toArray(data,k);data[k+3]=size;
  q.toArray(data,k+4);
  data[k+8]=phase;data[k+9]=strength;data[k+10]=trim;data[k+11]=bank;
  const [u,v,d,H]=gate(f,p);
  data[k+12]=u;data[k+13]=v;data[k+14]=d;data[k+15]=H;
  counts[level]++;total++;
  const on=Math.abs(u-.5)<.54&&Math.abs(v-.5)<.57;
  if(on&&near>d){near=d;index=i;time=f.time;}
  if(on&&d>0&&size/H>apparent){apparent=size/H;closest=[i,f.time];}
  if(on&&d>0&&size/H>.109){massive++;if(Math.abs(u-.5)<.18&&Math.abs(v-.5)<.18)central++;}
  if(i===0&&on)span++;
  if(age[i]&&on&&size>.142){
    const angle=q0[i].angleTo(q)*180/Math.PI;
    if(angle>peak.degrees)peak={degrees:angle,i,t:f.time,isLarge:size/H>.08};
  }
  q0[i].copy(q);age[i]=1;
}});
const group={hero:pitch(2),near:pitch(1),far:pitch(0)};
for(let j=0;j<frames;j++){
  f=timeline(first+j/fps);
  data.fill(0);
  flyFree(f,group);
  writeSync(fd,data);
}
closeSync(fd);
console.log({n,frames,fps,total,counts,near,index,time,apparent,closest,central,massive,span,peak});
