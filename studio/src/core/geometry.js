import {
  BufferGeometry, InstancedBufferGeometry, BufferAttribute, InstancedBufferAttribute,
  Float32BufferAttribute, Vector3, Sphere, Box3, Matrix4
} from 'three';
import {V, V2, TAU, clamp, mix, cos, sin} from './motion.js';

export function gridIndices(nx,ny,reverse=false,offset=0) {
  const n=nx+1, count=n*(ny+1)+offset;
  const indices = count>65535 ? new Uint32Array(nx*ny*6) : new Uint16Array(nx*ny*6);
  let t=0;
  for(let j=0;j<ny;j++){
    for(let i=0;i<nx;i++){
      const a=j*n+i+offset, b=a+1, c=a+n, d=c+1;
      if(reverse){
        indices[t++]=a;indices[t++]=c;indices[t++]=b;
        indices[t++]=b;indices[t++]=c;indices[t++]=d;
      } else {
        indices[t++]=a;indices[t++]=b;indices[t++]=c;
        indices[t++]=b;indices[t++]=d;indices[t++]=c;
      }
    }
  }
  return indices;
}

export function grid(nx,ny,point=null,reverse=false) {
  const geom = new BufferGeometry();
  const n=(nx+1)*(ny+1);
  const vs=new Float32Array(3*n), uv=new Float32Array(2*n);
  const p=V();
  for(let j=0,k=0;j<=ny;j++)for(let i=0;i<=nx;i++,k++){
    const u=i/nx,v=j/ny;
    uv[2*k]=u;uv[2*k+1]=v;
    p.set(u,v,0);
    if(point)point(p,u,v,i,j,k);
    p.toArray(vs,k*3);
  }
  geom.setIndex(new BufferAttribute(gridIndices(nx,ny,reverse),1));
  geom.setAttribute('position',new BufferAttribute(vs,3));
  geom.setAttribute('uv',new BufferAttribute(uv,2));
  if(point)geom.computeVertexNormals();
  return geom;
}

export function attribute(g,key,array,size,instance=false,normalized=false) {
  const Type=instance?InstancedBufferAttribute:BufferAttribute;
  g.setAttribute(key,new Type(Array.isArray(array)?new Float32Array(array):array,size,normalized));
  return g;
}

export function instances(source,count,attributes={}) {
  const geom=new InstancedBufferGeometry();
  geom.index=source.index;
  for(const key in source.attributes)geom.setAttribute(key,source.attributes[key]);
  for(const [key,data] of Object.entries(attributes))attribute(geom,key,data,data.length/count,true);
  geom.instanceCount=count;
  return geom;
}

export function shareSeam(g,nx,ny,acrossV=true) {
  const normal=g.getAttribute('normal');
  const a=V(),b=V();
  for(let i=0;i<=(acrossV?nx:ny);i++){
    const one=acrossV?i:i*(nx+1);
    const two=acrossV?one+ny*(nx+1):one+nx;
    a.fromBufferAttribute(normal,one).add(b.fromBufferAttribute(normal,two)).normalize();
    normal.setXYZ(one,a.x,a.y,a.z);
    normal.setXYZ(two,a.x,a.y,a.z);
  }
  return g;
}

// Pack surfaces with identical attribute layouts into one draw.
export function join(list) {
  if(!list.length)throw Error('Empty mesh list');
  const g=new BufferGeometry();
  const total=list.reduce((n,item)=>n+item.attributes.position.count,0);
  const indices=list.reduce((n,item)=>n+(item.index?.count??item.attributes.position.count),0);
  const index=total>65535?new Uint32Array(indices):new Uint16Array(indices);
  for(const [key,attr] of Object.entries(list[0].attributes)){
    const arr=new attr.array.constructor(total*attr.itemSize);
    let ofs=0;
    for(const item of list){
      const a=item.attributes[key];
      if(a?.itemSize!==attr.itemSize)throw Error('Attribute mismatch '+key);
      arr.set(a.array,ofs);
      ofs+=a.array.length;
    }
    attribute(g,key,arr,attr.itemSize,false,attr.normalized);
  }
  let ix=0,ofs=0;
  for(const item of list){
    if(item.index)for(const n of item.index.array)index[ix++]=n+ofs;
    else for(let n=0;n<item.attributes.position.count;n++)index[ix++]=n+ofs;
    ofs+=item.attributes.position.count;
  }
  g.setIndex(new BufferAttribute(index,1));
  return g;
}

export function points(attributes) {
  const geom=new BufferGeometry();
  const n=attributes.position.length/3;
  for(const [key,data] of Object.entries(attributes))attribute(geom,key,data,data.length/n);
  return geom;
}

export function faceNormals(g,awayFrom) {
  const a=g.attributes.normal, pos=g.attributes.position, v=V();
  for(let i=0;i<a.count;i++){
    v.fromBufferAttribute(pos,i).sub(awayFrom).normalize();
    a.setXYZ(i,v.x,v.y,v.z);
  }
  return g;
}

// Parallel transported frames keep the cross-section of long curved tendrils
// from rolling on itself near the inflection points of the centreline.
export function sweep(n,k,at,radius,preferred=V(0,1,0),elliptic=1) {
  const positions=[], binormals=[], normals=[];
  let prev=preferred.clone(), tangent=V();
  for(let i=0;i<=n;i++)positions.push(at(i/n));
  for(let i=0;i<=n;i++){
    tangent.subVectors(positions[Math.min(i+1,n)],positions[Math.max(i-1,0)]).normalize();
    if(Math.abs(prev.dot(tangent))>.999)prev=Math.abs(tangent.x)<.7?V(1,0,0):V(0,0,1);
    const b=V().crossVectors(tangent,prev).normalize();
    const up=V().crossVectors(b,tangent).normalize();
    binormals.push(b);normals.push(up);prev=up;
  }
  return shareSeam(grid(n,k,(p,u,v,i)=>{
    const r=typeof radius==='number'?radius:radius(u);
    p.copy(positions[i]).addScaledVector(normals[i],r*cos(TAU*v))
      .addScaledVector(binormals[i],r*elliptic*sin(TAU*v));
  },true),n,k);
}
