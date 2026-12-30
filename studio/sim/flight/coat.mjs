import '../../tools/geometry-hook.mjs';
import {V,X,Y,Z,rotate,sin,cos,PI,TAU,clamp,cubic,abs,mix,prng} from '../../src/core/motion.js';
import {whaleMesh} from '../../src/creatures/whaleMesh.js';
import {cornea,anchor} from '../../src/creatures/landmarks.js';
import {Skeleton,posture} from '../../src/creatures/skeleton.js';
import {CHIME,releaseTime} from '../../src/creatures/emission.js';
import {flight,physicalTime} from '../../src/shots/flight.js';

// Surface-area sampler over the *joined* hero resolution meshes. Keep
// weights, normals and section ids so a point will survive changes of pose.
export function coat(detail=.88){
  const geometry=whaleMesh(detail);
  const {position:P,normal:N,rig}=geometry.attributes;
  const triangles=geometry.index.array;
  const mass=new Float64Array(triangles.length/3);
  const a=V(),b=V(),c=V(),d=V();
  let area=0;
  for(let i=0;i<triangles.length;i+=3){
    const ia=triangles[i];
    a.fromBufferAttribute(P,ia);
    b.fromBufferAttribute(P,triangles[i+1]).sub(a);
    c.fromBufferAttribute(P,triangles[i+2]).sub(a);
    const face=.5*d.crossVectors(b,c).length();
    if(Number.isFinite(face)&&face>1e-11&&rig.getY(ia)<3.99)area+=face;
    mass[i/3]=area;
  }
  function sample(rng){
    let i=0,j=mass.length-1,u=rng(0,area);
    while(i<j){
      const m=(i+j)>>1;
      if(mass[m]<u)i=m+1;else j=m;
    }
    const x=triangles[i*3],y=triangles[i*3+1],z=triangles[i*3+2];
    const l=Math.sqrt(rng()),r=l*rng();
    const blend=attr=>V().fromBufferAttribute(attr,x).multiplyScalar(1-l)
      .addScaledVector(b.fromBufferAttribute(attr,y),l-r)
      .addScaledVector(c.fromBufferAttribute(attr,z),r);
    const p=blend(P),n=blend(N).normalize();
    const bone=rig.getX(x)*(1-l)+rig.getX(y)*(l-r)+rig.getX(z)*r;
    const part=rig.getY(x);
    return {p,n,bone,part,birth:releaseTime(p)};
  }
  return {area,sample,geometry};
}

export function points(surface,rng,count,tries=14){
  const set=[{p:cornea.clone(),n:Z.clone(),bone:anchor,part:5,birth:releaseTime(cornea)-.021}];
  for(let j=1;j<count;j++){
    let winner=-1,best;
    for(let i=0;i<tries;i++){
      const q=surface.sample(rng);
      let value=2e3;
      for(let k=0;k<set.length;k++){
        const d=q.p.distanceToSquared(set[k].p);
        if(d<value)value=d;
      }
      // Fluttering tips and the broken contour of the lower lip need
      // extra samples to remain identifiable in the long view.
      const edge=1.-Math.min(1,abs(q.n.z-.31*q.n.y));
      const weight=1.+.39*edge+.31*cubic(-3.4,-8.59,q.p.x)+.27*cubic(1.56,4.6,abs(q.p.z));
      const rank=value*weight;
      if(rank>winner){best=q;winner=rank;}
    }
    set.push(best);
  }
  return set;
}

export class MovingCoat{
  constructor(){this.rig=new Skeleton();}
  at(s){
    const t=CHIME+s;
    const tau=physicalTime(t);
    this.w=flight(tau);
    this.rig.solve(posture(4.71+tau,this.w));
    this.time=s;
    return this;
  }
  world(a,out=V()){
    return this.rig.skinPoint(a.p,a.bone,out).applyQuaternion(this.w.rotation).add(this.w.position);
  }
  vector(a,out=V()){
    return this.rig.normal(a.n,a.bone,out).applyQuaternion(this.w.rotation).normalize();
  }
}
