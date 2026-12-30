import {V,X,Y,Z,clamp,prng,cubic,sin,cos,mix,TAU} from '../core/motion.js';
import {releaseTime,CHIME} from './emission.js';
import {Skeleton,posture} from './skeleton.js';
import {flight,physicalTime} from '../shots/flight.js';
import {grid,instances} from '../core/geometry.js';

const rate=112,steps=rate*5;
const P=V(),N=V(),A=V(),B=V(),C=V();
// A stratified integral over the actual surface. Each point inherits the
// velocity on the frame of its departure, including angular velocity at the
// tips. Bucket these events by time so only a few hundred poses are needed.
export function goldLeaf(whale,count=94812){
  const g=whale.body.geometry,tri=g.index.array,material=whale.chart.strokes.geometry;
  const {position:p,normal:n,rig:r}=g.attributes;
  const measure=new Float32Array(tri.length/3);
  let area=0;
  for(let i=0;i<tri.length;i+=3){
    A.fromBufferAttribute(p,tri[i]);
    B.fromBufferAttribute(p,tri[i+1]).sub(A);
    C.fromBufferAttribute(p,tri[i+2]).sub(A);
    if(r.getY(tri[i])<3.91)area+=B.cross(C).length()*.5;
    measure[i/3]=area;
  }
  const rng=prng(275317);
  const points=new Float32Array(count*4),axes=new Float32Array(count*4);
  const release=new Float32Array(count*4),vel=new Float32Array(count*4);
  const seeds=new Float32Array(count*4);
  const head=new Int32Array(steps).fill(-1),chain=new Int32Array(count);
  const shell=Math.round(.817*count);
  let j=0;
  for(let i=0;i<count;i++){
    const k=i*4;
    let joint,vein=0;
    if(i<shell){
      const target=(i+rng())*area/shell;
      while(j<measure.length-1&&measure[j]<target)j++;
      const a=tri[j*3],b=tri[j*3+1],c=tri[j*3+2];
      const t=Math.sqrt(rng()),u=rng()*t;
      P.fromBufferAttribute(p,a).multiplyScalar(1-t)
        .addScaledVector(B.fromBufferAttribute(p,b),t-u).addScaledVector(C.fromBufferAttribute(p,c),u);
      N.fromBufferAttribute(n,a).multiplyScalar(1-t)
        .addScaledVector(B.fromBufferAttribute(n,b),t-u).addScaledVector(C.fromBufferAttribute(n,c),u).normalize();
      joint=r.getX(a)*(1-t)+r.getX(b)*(t-u)+r.getX(c)*u;
    }else{
      const source=material.attributes,h=rng.int(0,source.position.count-1);
      P.fromBufferAttribute(source.position,h);
      N.fromBufferAttribute(source.normal,h);
      joint=source.detail0.getX(h);
      vein=(.37+.63*source.ink.getZ(h))*rng(.261,1.123);
      P.addScaledVector(N,rng(-.002,.014));
    }
    P.toArray(points,k);
    points[k+3]=joint;
    N.toArray(axes,k);
    axes[k+3]=vein;
    const when=clamp(releaseTime(P)+rng(-.059,.044)+rng(-.024,.024)-.013*vein,.006,4.27);
    release[k+3]=when;
    const key=Math.round(rate*when);
    chain[i]=head[key];head[key]=i;
    seeds[k]=rng();seeds[k+1]=rng();seeds[k+2]=rng();seeds[k+3]=rng();
    vel[k+3]=rng();
  }
  const part=new Skeleton(),yesterday=new Skeleton();
  let prev;
  for(let k=0;k<steps;k++){
    const s=k/rate;
    const tau=physicalTime(CHIME+s),w=flight(tau);
    part.solve(posture(4.71+tau,w));
    if(k&&head[k]!==-1){
      for(let i=head[k];i!==-1;i=chain[i]){
        const l=i*4,joint=points[l+3];
        P.fromArray(points,l);N.fromArray(axes,l);
        part.skinPoint(P,joint,A).applyQuaternion(w.rotation).add(w.position);
        yesterday.skinPoint(P,joint,B).applyQuaternion(prev.rotation).add(prev.position);
        C.subVectors(A,B).multiplyScalar(rate);
        A.addScaledVector(C,release[l+3]-s).toArray(release,l);
        const v=vel[l+3];
        part.normal(N,joint,B).applyQuaternion(w.rotation);
        C.addScaledVector(B,.433+v*1.82).toArray(vel,l);
      }
    }
    for(let i=0;i<part.bones.length;i++)yesterday.bones[i].matrix.copy(part.bones[i].matrix);
    prev=w;
  }
  part.dispose();yesterday.dispose();
  return instances(grid(1,1),count,{aCoat:points,aAxis:axes,aBirth:release,aVelocity:vel,aDice:seeds});
}
