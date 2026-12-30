import {V,clamp} from '../src/core/motion.js';
import {timeline} from '../src/shots/timeline.js';
import {Whale} from '../src/creatures/whale.js';
import {Scene} from 'three';

const n=V(),obj=V(),ray=V(),q=V(),step=V(),dir=V();
const ior=1.3366;
function normal(p,s,k){
  const f=k.ligament,tiltX=f?.tiltX??0,tiltZ=f?.tiltZ??0;
  q.copy(p).multiply(s);
  q.x-=tiltX*q.y;q.z-=tiltZ*q.y;
  const {x,y,z}=q,{a,b,c,d}=k;
  const l=x*x-z*z,m=2*x*z;
  n.set(2*(x-b*x-c*z-d*x*y),2*y-a*(7.5*y*y-1.5)-d*l,2*(z-c*x+b*z+d*z*y));
  n.y-=n.x*tiltX+n.z*tiltZ;
  n.multiply(s);
  return q.lengthSq()-1-a*y*(2.5*y*y-1.5)-b*l-c*m-d*y*l;
}
function gradient(p,b,e){
  obj.subVectors(b,p);ray.subVectors(b,e);
  const m=ior/obj.length(),r=1/ray.length();
  dir.copy(obj).multiplyScalar(m).addScaledVector(ray,r);
  return m+r;
}
function measure(p,b,e,s,k){
  const distance=Math.abs(normal(b,s,k));
  gradient(p,b,e);
  n.normalize();
  const residual=dir.addScaledVector(n,-n.dot(dir)).length();
  return [distance,residual];
}

export function legacy(p,e,s,k,count=6){
  const radii=V(1,1,1).divide(s),axis=e.clone().multiply(s).normalize(),b=V();
  for(let i=0;i<count;i++){
    b.copy(axis).multiply(radii);
    const w=gradient(p,b,e);
    dir.multiply(radii);
    const angle=axis.dot(dir);
    const g=dir.addScaledVector(axis,-angle);
    const rate=Math.max(.47,w*.345*radii.lengthSq()-angle);
    axis.addScaledVector(g,-.861/rate).normalize();
  }
  return b.copy(axis).multiply(radii);
}

export function stationary(p,e,s,k,count=6,weight=.905){
  const b=e.clone().multiply(s).normalize().divide(s);
  for(let i=0;i<count;i++){
    const f=normal(b,s,k);
    const scale=1/n.length();
    n.multiplyScalar(scale);
    const w=gradient(p,b,e);
    const angle=n.dot(dir);
    const g=dir.addScaledVector(n,-angle);
    const rate=Math.max(.44,w-angle*clamp(2*scale,.61,1.5));
    b.addScaledVector(n,-scale*f).addScaledVector(g,-weight/rate);
  }
  return b;
}

const i0=V(),i1=V(),off=V(),h0=V(),h1=V(),back=V(),basisX=V(1,0,0),basisY=V(0,1,0);
export function newton(p,e,s,k,count=5,weight=1){
  const b=e.clone().multiply(s).normalize().divide(s);
  const tiltX=k.ligament?.tiltX??0,tiltZ=k.ligament?.tiltZ??0;
  for(let i=0;i<count;i++){
    const f=normal(b,s,k),r=1/n.length();
    n.multiplyScalar(r);
    off.copy(n).multiplyScalar(-f*r);
    const w=gradient(p,b,e);
    const lambda=n.dot(dir)*r;
    const m=ior/obj.length(),j=1/ray.length();
    obj.normalize();ray.normalize();
    i0.crossVectors(n,Math.abs(n.y)<.78?basisY:basisX).normalize();
    i1.crossVectors(n,i0);
    const hessian=(u,out)=>{
      const sy=u.y*s.y,sx=u.x*s.x-tiltX*sy,sz=u.z*s.z-tiltZ*sy;
      const x=2*((1-k.b-k.d*q.y)*sx-k.d*q.x*sy-k.c*sz);
      const z=2*((1+k.b+k.d*q.y)*sz+k.d*q.z*sy-k.c*sx);
      const y=(2-15*k.a*q.y)*sy+2*k.d*(q.z*sz-q.x*sx);
      out.set(x*s.x,(y-tiltX*x-tiltZ*z)*s.y,z*s.z).multiplyScalar(-lambda)
          .addScaledVector(u,w).addScaledVector(obj,-m*obj.dot(u)).addScaledVector(ray,-j*ray.dot(u));
    };
    hessian(i0,h0);hessian(i1,h1);
    let a=i0.dot(h0),d=i1.dot(h1),c=i1.dot(h0);
    const damping=Math.max(0.,.086+.5*(Math.hypot(a-d,2*c)-a-d));
    a+=damping;d+=damping;
    const det=a*d-c*c;
    const tx=dir.dot(i0)+off.dot(h0),ty=dir.dot(i1)+off.dot(h1);
    step.copy(i0).multiplyScalar((c*ty-d*tx)/det).addScaledVector(i1,(c*tx-a*ty)/det);
    b.add(off).addScaledVector(step,Math.min(weight,.548/Math.max(1e-8,step.length())));
  }
  return b;
}
function summary(label,x){
  x.sort((a,b)=>a-b);
  const values=[.5,.95,.99,.999,1].map(q=>+x[Math.floor((x.length-1)*q)].toPrecision(4));
  console.log(label.padEnd(37,' '),values);
}
export function audition(model=stationary,count=6,weight=.905,skip=500,frames=38,verbose=false){
  const whale=new Whale({scene:new Scene(),u:{}},null,.408);
  const {position:v,rig:j}=whale.body.geometry.attributes;
  const p=V(),s=V(),e=V(),b=V();
  const distance=[],error=[],location=[],energy=[];
  let peak=0,when=null;
  for(let i=0;i<frames;i++){
    const t=105.49+1.675*i/(frames-1);
    const f=timeline(t),k=f.dew,h=Math.sqrt(k.stretch);
    s.set(h,1/k.stretch,h);
    e.subVectors(f.eye,k.center).multiplyScalar(1/k.radius);
    whale.update(f,f.memory);
    let at=0,large=0;
    for(let ii=i%skip;ii<v.count;ii+=skip){
      whale.point(b.fromBufferAttribute(v,ii),j.getX(ii),p);
      const a=model(p,e,s,k,count,weight);
      const correct=stationary(p,e,s,k,71,.98);
      const [d,g]=measure(p,a,e,s,k);
      const delta=a.distanceTo(correct);
      const px=720/(2*Math.tan(f.fov*Math.PI/360)*e.length());
      const gap=delta*px;
      const w=gap*f.memory.alpha;
      if(w>peak){peak=w;when=[t,ii,w,p.toArray(),d,g];}
      distance.push(d);error.push(g);location.push(gap);energy.push(w);
      at=Math.max(at,w);
      if(w>.15)large++;
    }
    if(verbose)console.log(t.toFixed(4),at.toPrecision(3),large);
  }
  console.log(model.name,count,weight,'n',energy.length,'peak',when);
  summary('norm of surface residual',distance);
  summary('tangent gradient of optical length',error);
  summary('720px frame, displacement pixels',location);
  summary('720px frame, opacity-weighted pixels',energy);
  return peak;
}
