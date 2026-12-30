// Join a dense rectangular body loft to the closed cross-sections of the
// flippers and flukes. The loops use equal polar angles in the body's UV
// chart. The last band zips two different densities without a T junction.
import {BufferAttribute} from 'three';
import {TAU,abs,clamp,mix,V} from '../core/motion.js';
import {Xat,Uat,hidePoint,mouth,pleatMask,mantleUV,chestV,stockUV} from './anatomy.js';
import {backJoint} from './skeleton.js';

function radial(loop,a){
  let i=0;
  while(i<loop.length&&loop[i].a<a)i++;
  const p=loop[i===0?loop.length-1:i-1],q=loop[i%loop.length];
  const x=Math.cos(a),y=Math.sin(a);
  const lp=x*p.y-y*p.x,lq=x*q.y-y*q.x;
  const t=clamp(lp/(lp-lq));
  return {u:mix(p.u,q.u,t),v:mix(p.v,q.v,t)};
}
function zipper(A,B,push){
  // Begin at an outer vertex and its immediately preceding inner vertex.
  let i=0,j=0;
  while(j<B.length&&B[j].a<A[0].a)j++;
  const start=j-1,goal=start+B.length;
  j=start;
  const point=(array,k)=>array[(k+array.length)%array.length];
  const next=(array,k)=>point(array,k).a+Math.floor(k/array.length)*TAU;
  while(i<A.length||j<goal){
    const a=point(A,i),b=point(B,j);
    if(j===goal||(i<A.length&&next(A,i+1)<next(B,j+1))){
      push(a.id,point(A,++i).id,b.id);
    }else push(a.id,point(B,++j).id,b.id);
  }
}

export function attach(flesh,nx,ny,fin,span,around,side,tail=false){
  const sx=tail?-8.599:.249,sy=tail?.25:.3054,scale=tail?1.11:8.94;
  const chart=tail?stockUV:mantleUV;
  function polar(u,v){
    const x=Xat(u)-sx,y=(sy-v)*scale;
    return {u,v,x,y,a:Math.atan2(y,x),id:-1};
  }
  const attr=flesh.attributes,uv=attr.uv;
  const n=nx+1,oldCount=uv.count;
  const x=i=>uv.getX(i),y=j=>side>0?uv.getY(j*n):1-uv.getY((ny-j)*n);
  const link=(i,j)=>i+n*(side>0?j:ny-j);
  function bounds(t,a,b){
    let i=0,j=0;
    while(t(i+1)<=a)i++;
    while(t(j)<b)j++;
    return [i,j];
  }
  const [i0,i1]=tail?bounds(x,.851,.963):bounds(x,.296,.441);
  const [j0,j1]=tail?bounds(y,.046,.454):bounds(y,.227,.405);
  const box=[],rim=[];
  for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){
    if(i!==i0&&i!==i1&&j!==j0&&j!==j1)continue;
    const item=polar(x(i),y(j));
    item.id=link(i,j);
    box.push(item);
  }
  for(let j=0;j<around;j++)rim.push(polar(...chart(j/around)));
  const order=(a,b)=>a.a-b.a;
  box.sort(order);
  const ring=rim.slice().sort(order);
  const layers=Math.max(2,Math.round((i1-i0+j1-j0)*(tail?.031:.117)));
  const count=oldCount+box.length*layers+around;
  for(const [name,b] of Object.entries(attr)){
    const a=new Float32Array(b.itemSize*count);
    a.set(b.array);
    flesh.setAttribute(name,new BufferAttribute(a,b.itemSize));
  }
  let cursor=oldCount;
  const pos=V();
  function add(point){
    const {u,v}=point,index=cursor++;
    point.id=index;
    const t=side===1?v:1-v;
    hidePoint(u,t,pos);
    attr.position.setXYZ(index,pos.x,pos.y,pos.z);
    attr.uv.setXY(index,u,t);
    attr.rig.setXYZW(index,backJoint(u),0,mouth(u),pleatMask(u,v));
  }
  const src=flesh.index.array;
  const dst=new (count>65535?Uint32Array:Uint16Array)(src.length+6*(layers+1)*box.length+around*3);
  let size=0;
  const minj=side>0?j0:ny-j1,maxj=side>0?j1:ny-j0;
  for(let k=0;k<src.length;k+=3){
    const t=Math.min(src[k],src[k+1],src[k+2]),j=Math.floor(t/n);
    const i=Math.min(src[k]%n,src[k+1]%n,src[k+2]%n);
    if(t<=(ny+1)*n-1&&j>=minj&&j<maxj&&i>=i0&&i<i1)continue;
    dst[size++]=src[k];dst[size++]=src[k+1];dst[size++]=src[k+2];
  }
  function triangle(a,b,c){
    dst[size++]=a;dst[size++]=side>0?b:c;dst[size++]=side>0?c:b;
  }
  const inner=box.map(p=>radial(ring,p.a));
  let previous=box;
  for(let j=1;j<=layers;j++){
    const loop=[];
    for(let i=0;i<box.length;i++){
      const start=box[i],end=inner[i];
      const d=Math.hypot(16*(start.u-end.u),scale*(start.v-end.v));
      const gap=tail?.371:clamp(3.18/(d*nx),.113,.517);
      const s=j/layers*(1-gap);
      const p=polar(mix(start.u,end.u,s),mix(start.v,end.v,s));
      p.a=start.a;
      add(p);loop.push(p);
    }
    for(let i=0;i<loop.length;i++){
      const k=(i+1)%loop.length;
      triangle(previous[i].id,previous[k].id,loop[i].id);
      triangle(previous[k].id,loop[k].id,loop[i].id);
    }
    previous=loop;
  }
  // Use duplicate seam vertices only to preserve the two UV systems.
  for(const p of rim)add(p);
  zipper(previous,ring,triangle);
  flesh.setIndex(new BufferAttribute(dst.slice(0,size),1));
  const mid=V(),nb=V();
  const F=fin.attributes;
  for(let j=0;j<=around;j++){
    const z=rim[j%around],k=j*(span+1);
    pos.fromBufferAttribute(attr.position,z.id);
    F.position.setXYZ(k,pos.x,pos.y,pos.z);
    F.rig.setX(k,attr.rig.getX(z.id));
    const h=.0001;
    const v=side>0?z.v:1-z.v,u=z.u;
    mid.copy(hidePoint(u+h,v)).sub(hidePoint(u-h,v));
    nb.copy(hidePoint(u,v+h)).sub(hidePoint(u,v-h));
    mid.cross(nb).normalize();
    F.normal.setXYZ(k,mid.x,mid.y,mid.z);
    attr.normal.setXYZ(z.id,mid.x,mid.y,mid.z);
  }
  const temp=V();
  for(let i=0;i<F.position.count;i++){
    const p=temp.fromBufferAttribute(F.position,i);
    const v=i%(span+1)===0?rim[Math.floor(i/(span+1))%around].v:chestV(p.x,p.y);
    F.rig.setZ(i,side>0?v:1-v);
    F.rig.setW(i,pleatMask(Uat(p.x),v));
  }
  // Smooth body normals are evaluated in UV space, independent of the
  // tessellation density and of the short faces at the seam.
  for(let i=oldCount;i<oldCount+layers*box.length;i++){
    const u=attr.uv.getX(i),v=attr.uv.getY(i),h=(tail?.278:.825)/ny;
    mid.copy(hidePoint(u+h,v)).sub(hidePoint(u-h,v));
    nb.copy(hidePoint(u,v+1.62*h)).sub(hidePoint(u,v-1.62*h));
    mid.cross(nb).normalize();
    attr.normal.setXYZ(i,mid.x,mid.y,mid.z);
  }
  return {flesh,fin,ring:rim.map(p=>p.id),span,around,side};
}
