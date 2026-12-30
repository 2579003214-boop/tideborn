import './geometry-hook.mjs';
const {Formation}=await import('../src/creatures/current.js');
import {frame} from '../src/core/frame.js';
import {V,clamp} from '../src/core/motion.js';
import {CURRENT} from '../src/shots/garden.js';
import {silver,BASIN} from '../src/shots/current.js';
export function checkSchool(samples=96){
  const fish=new Formation(),p=V(),q=V();
  let minArrow=1,minGap=1e6,minLight=1e6,minEye=1e6,minShade=2,maxShade=-1,error=0;
  let closest=0,turns=0,total=0;
  const guide=V(),ray=V(),axis=V(),side=V(),offset=V();
  let r=0,len=0,s=0;
  const group={
    stage:{u:{uSun:{value:V()}}},
    pick(){return group;},
    write(x,y,z,length,a,b,c,d,phase,stroke,turn,tint,bias,scale,transmission){
      total++;
      error=Math.max(error,Math.abs(a*a+b*b+c*c+d*d-1));
      axis.set(1-2*(b*b+c*c),2*(a*b+d*c),2*(a*c-d*b));
      minShade=Math.min(minShade,transmission);maxShade=Math.max(maxShade,transmission);
      p.set(x,y,z);
      q.subVectors(p,guide);
      minEye=Math.min(minEye,q.length()-length*.501);
      minLight=Math.min(minLight,p.distanceTo(offset)-length*.501);
      let depth=ray.dot(q);
      if(depth<0||depth>len)return;
      let pitch=axis.dot(ray);
      side.copy(axis).addScaledVector(ray,-pitch);
      q.addScaledVector(ray,-depth);
      const loc=clamp(-side.dot(q)/(side.lengthSq()+1.e-7),-length*.47,length*.47);
      const dist=q.addScaledVector(side,loc).length()-length*.136-r*depth/len;
      if(dist<minGap){minGap=dist;closest=s;}
    }
  };
  for(let i=0;i<=Math.ceil(samples*(BASIN-CURRENT));i++){
    s=Math.min(i/samples,BASIN-CURRENT);
    const f=silver(frame(CURRENT+s),s);
    guide.copy(f.eye);offset.copy(f.ember);r=f.ember.w;
    ray.subVectors(offset,guide);len=ray.length();ray.normalize();
    group.stage.u.uSun.value.copy(f.sun);
    fish.swim(group,s);
  }
  const tr=fish.track,step=10*fish.count;
  for(let i=3;i<tr.length-step;i+=10){
    const d=tr[i]*tr[i+step]+tr[i+1]*tr[i+1+step]+tr[i+2]*tr[i+2+step]+tr[i+3]*tr[i+3+step];
    minArrow=Math.min(minArrow,d);
    if(d<.934)turns++;
  }
  return {total,error,minGap,closest,minEye,minLight,maxAngle:2*Math.acos(minArrow),turns,minShade,maxShade};
}
if(process.argv[1]?.endsWith('silver-archive.mjs'))console.log(checkSchool());
