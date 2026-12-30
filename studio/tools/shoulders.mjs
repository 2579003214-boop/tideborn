import './geometry-hook.mjs';
import {V,TAU,clamp,cubic} from '../src/core/motion.js';
import {posture,Skeleton} from '../src/creatures/skeleton.js';
import {whaleMesh} from '../src/creatures/whaleMesh.js';
const {journey}=await import('../src/shots/currentRider.js');
const {timeline}=await import('../src/shots/timeline.js');
const {accompanying}=await import('../src/creatures/companions.js');

export function poseAt(t,which=-1){
  if(which>=0)return accompanying(t,which);
  if(t<49.11)return timeline(t).whale;
  return journey(t);
}
export function study(g,first=32.109,last=99.115,fps=24,which=-1,kind=1){
  const {position:p,normal:n,rig:r,uv}=g.attributes,index=g.index.array;
  const A=V(),B=V(),C=V(),U=V(),W=V(),T=V();
  const rig=new Skeleton();
  let range={area:Infinity,cosine:Infinity,stretch:0,triangles:0};
  const cells=[],markers=new Map();
  function make(i){
    if(!markers.has(i)){
      const p0=V().fromBufferAttribute(p,i);
      const u=uv.getX(i),rib=(6.08-p0.x)/16.;
      const normal=V().fromBufferAttribute(n,i);
      const ab=.027*cubic(.05,.32,rib)*cubic(.71,.38,rib)*cubic(-.07,-.94,normal.y)*cubic(.179,.048,u);
      markers.set(i,{i,j:r.getX(i),p:p0,now:V(),normal,ab,u});
    }
    return markers.get(i);
  }
  for(let i=0;i<index.length;i+=3){
    const k=index[i];
    if(r.getY(k)!==kind||uv.getX(k)>.416)continue;
    const x=make(k),y=make(index[i+1]),z=make(index[i+2]);
    const cross=U.subVectors(y.p,x.p).cross(W.subVectors(z.p,x.p));
    cells.push({x,y,z,area:cross.length(),rest:cross.clone().normalize()});
  }
  const points=Array.from(markers.values());
  for(let h=0;h<=(last-first)*fps;h++){
    const t=first+h/fps,w=poseAt(t,which);
    if(!w)continue;
    rig.solve(posture(t,w));
    for(const {p,j,now,normal,ab} of points)
      rig.skinPoint(A.copy(p).addScaledVector(normal,ab*(w.breath??0)),j,now);
    for(const {x,y,z,area,rest} of cells){
      const d=U.subVectors(y.now,x.now).cross(W.subVectors(z.now,x.now));
      const a=d.length()/area;
      const mu=d.normalize().dot(rig.normal(rest,x.j,T));
      if(mu<range.cosine){range.cosine=mu;range.at=[t,x.u,uv.getY(x.i),x.j];}
      if(a<range.area){range.area=a;range.low=[t,x.u,uv.getY(x.i),x.j];}
      if(a>range.stretch){range.stretch=a;range.high=[t,x.u,uv.getY(x.i),x.j];}
      range.triangles++;
    }
  }
  return range;
}
if(import.meta.main){
  console.log('Hero',study(whaleMesh(Number(process.argv[2]||.88)),32.109,99.118,Number(process.argv[3]||24)));
  for(let i=0;i<2;i++)console.log('Pair',i,study(whaleMesh(.165),54.669,61.228,24,i));
}
