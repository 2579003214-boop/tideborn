import {SphereGeometry, Matrix4, Quaternion} from 'three';
import {V, TAU, sin, cos, abs, clamp, mix, prng, gauss, cubic, profile} from '../core/motion.js';
import {grid, join, attribute, shareSeam, sweep} from '../core/geometry.js';
import {hidePoint, frameAt, mouth, pleatUV, pleatMask, bodyEnd, eyeU, eyeV,
  mantle, blade, dorsalPoint, tubercles, part, Uat, Xat} from './anatomy.js';
import {pointJoint, backJoint, wingJoint, tailJoint} from './skeleton.js';
import {attach} from './shoulder.js';

const pos=V(), uv=new Float32Array(2);
function bind(g,kind,side=1,uvData=null) {
  const n=g.attributes.position.count;
  const data=new Float32Array(n*4);
  for(let i=0;i<n;i++){
    pos.fromBufferAttribute(g.attributes.position,i);
    const u=g.attributes.uv.getX(i), v=g.attributes.uv.getY(i);
    data[4*i]=pointJoint(pos,kind,u,side);
    data[4*i+1]=kind;
    data[4*i+2]=side;
    data[4*i+3]=0;
    if(uvData)uvData(data,4*i,kind,pos,u,v);
  }
  return attribute(g,'rig',data,4);
}

const stations=profile([[0,0],[.042,.008],[.096,.033],[.365,.232],[.535,.321],
  [.67,.490],[.87,.784],[.966,.925],[1,bodyEnd]]);
const around=profile([[0,0],[.102,.070],[.15,.129],[.225,.196],[.31,.258],[.36,.305],[.5,.5]]);
const tip=[.95,.955,.959,.961,.9623,.9632,.9638,.9644,bodyEnd];
export function body(nx=384,ny=320){
  // Place the tubercles directly into the loft. This keeps the nodules attached
  // on grazing views, even when the head twists or the throat flexes.
  const marks=tubercles().map(([u,v,r])=>({
    u,v,r, ...frameAt(u,v)
  }));
  const byStation=[],coordU=[],coordV=[];
  for(let i=0;i<=nx;i++){
    const m=nx-tip.length;
    const u=i>m?tip[i-m-1]:stations(.983*i/m)[0]; coordU.push(u);
    byStation.push(marks.filter(m=>abs(u-m.u)*16<m.r*2.5));
  }
  for(let i=0;i<=ny;i++)coordV.push(i>ny/2?1-around(1-i/ny)[0]:around(i/ny)[0]);
  const dimples=new Float32Array((nx+1)*(ny+1));
  const geom=grid(nx,ny,(p,s,v)=>{
    const i=Math.round(s*nx),j=Math.round(v*ny),u=coordU[i],phi=coordV[j];
    hidePoint(u,phi,p);
    const lip=Math.abs(Math.min(phi,1-phi)-mouth(u));
    const gate=cubic(.006,.018,lip);
    let height=0;
    for(const mark of byStation[i]){
      const r2=p.distanceToSquared(mark.center)/(mark.r*mark.r);
      if(r2>5.5)continue;
      const amp=gate*Math.exp(-r2*1.65);
      height+=amp;
      p.addScaledVector(mark.normal,mark.r*amp*.53);
    }
    dimples[j*(nx+1)+i]=height;
  });
  shareSeam(geom,nx,ny);
  for(let i=0;i<geom.attributes.uv.count;i++){
    geom.attributes.uv.setXY(i,coordU[i%(nx+1)],coordV[Math.floor(i/(nx+1))]);
  }
  return bind(geom,part.hide,1,(d,i,_,p,u,v)=>{
    d[i+2]=mouth(u);
    d[i+3]=pleatMask(u,Math.min(v,1-v))-dimples[i/4];
  });
}

export function appendages(detail=1){
  const meshes=[];
  const surface=(n,m,kind,fn,side,reverse=false)=>{
    const a=Math.round(n*detail),b=Math.max(kind===part.wing?16:kind===part.tail?54:5,Math.round(m*detail));
    const geom=grid(a,b,(p,u,v)=>fn(u,v,side,p),reverse);
    shareSeam(geom,a,b);
    meshes.push(bind(geom,kind,side));
  };
  for(const side of [-1,1]){
    surface(179,49,part.wing,mantle,side,side>0);
    surface(112,64,part.tail,blade,side,side>0);
  }
  surface(40,20,part.dorsal,(u,v,side,p)=>dorsalPoint(u,v,p),1);
  return meshes;
}

export function features(detail=1){
  const meshes=[];
  for(const s of [-1,1]){
    const blow=sweep(30,8,t=>{
      const u=.248+t*.030;
      const a=(.119+.061*(1-t))/9.1;
      const v=s>0?a:1-a;
      return hidePoint(u,v).add(V(0,.009,0));
    },t=>.026*Math.pow(sin(Math.PI*t),.46)+.002,V(0,1,0),1.12);
    meshes.push(bind(blow,part.blow,s));
  }
  return meshes;
}

export function whaleMesh(detail=1) {
  const nx=Math.round(394*detail)+tip.length,ny=Math.round(344*detail);
  const flesh=body(nx,ny),blades=appendages(detail);
  const seams=[],stocks=[];
  for(let i=0;i<2;i++){
    const span=Math.round(179*detail),around=Math.max(16,Math.round(49*detail));
    const {ring}=attach(flesh,nx,ny,blades[i*2],span,around,i?1:-1);
    seams.push({ring,span,around});
  }
  for(let i=0;i<2;i++){
    const span=Math.round(112*detail),around=Math.max(54,Math.round(64*detail));
    const {ring}=attach(flesh,nx,ny,blades[i*2+1],span,around,i?1:-1,true);
    stocks.push({ring,span,around});
  }
  const result=join([flesh,...blades,...features(Math.max(.55,detail))]);
  seams[0].start=flesh.attributes.position.count;
  seams[1].start=seams[0].start+blades[0].attributes.position.count+blades[1].attributes.position.count;
  result.userData.seams=seams;
  stocks[0].start=seams[0].start+blades[0].attributes.position.count;
  stocks[1].start=seams[1].start+blades[2].attributes.position.count;
  result.userData.stocks=stocks;
  return result;
}
