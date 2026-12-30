import './geometry-hook.mjs';
import {V,clamp} from '../src/core/motion.js';
import {timeline} from '../src/shots/timeline.js';
const {migration}=await import('../src/creatures/ascension.js');
import {gate} from './migration.mjs';

export function census(t,shot=timeline){
  const f=shot(t),paths=migration(),s=t-paths.chime;
  const labels=['tail','torso','port','wing','face','choir'];
  const bands=labels.map(()=>[]);
  let near=500,low=-1,hero;
  for(let i=0;i<paths.count;i++){
    const k=i*12,m=paths.cards;
    if(m[k]>s)continue;
    const w=paths.sample(i,s),p=gate(f,w);
    if(Math.abs(p[0]-.5)<.62&&Math.abs(p[1]-.5)<.62&&p[2]<near){near=p[2];low=i;}
    if(!i)hero=p;
    const x=m[k+8],z=m[k+9];
    if(m[k+10]!==0)continue;
    const band=x<-7.8?0:z< -1.9?2:z>1.9?3:x>1?4:1;
    bands[band].push(p);
    bands[5].push(p);
  }
  const print=p=>p.map(x=>x.toFixed(3)).join(' ');
  let words=[];
  for(let i=0;i<bands.length;i++){
    const b=bands[i],n=b.length;
    if(!n)continue;
    const e=[];
    for(let j=0;j<2;j++){
      const a=b.map(p=>p[j]).sort((a,b)=>a-b);
      e.push(a[Math.floor(n*.024)],a[Math.floor(n*.975)]);
    }
    words.push(labels[i]+' '+print(e));
  }
  let sun=gate(f,f.eye.clone().addScaledVector(f.sun,1e4));
  return {f,near,low,hero,sun,bands,result:t.toFixed(3)+' '+words.join(' / ')+' cam '+f.eye.y.toFixed(2)+' near '+near.toFixed(2)+'#'+low};
}
if(process.argv[1]?.endsWith('murmuration.mjs')){
  const args=process.argv.slice(2).map(Number);
  for(const t of args.length?args:[95.785,96.073,96.41,96.859,97.31,98.012,99.11])
    console.log(census(t).result);
}
