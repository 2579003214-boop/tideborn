import './geometry-hook.mjs';
import {Matrix4,Mesh,MeshBasicMaterial,DoubleSide,Raycaster,Box3} from 'three';
import {V,Y,X} from '../src/core/motion.js';
const {ternRoutes,travel,birdOrientation}=await import('../src/creatures/tern.js');
const {CAPES}=await import('../src/land/coast.js');
const {rocks}=await import('../src/land/geology.js');
const coast=rocks();
export function obstructions(){
  const mat=new MeshBasicMaterial({side:DoubleSide});
  return CAPES.map(([type,x,z,h,angle,w,d,y,level,sign=1])=>{
    const m=new Mesh(coast[type][level],mat);
    m.position.set(x,y,z);
    m.rotation.y=angle;
    m.scale.set(sign*w*h/100,h/100,d*h/100);
    m.updateMatrixWorld(true);
    const b=new Box3().setFromObject(m).expandByScalar(2.);
    return {m,b,name:type+'@'+x};
  });
}
export function flightCheck(key,scale){
  const birds=ternRoutes[key],night=key==='night';
  const rocky=obstructions();
  const ray=new Raycaster();
  const n=night?655:738;
  const land=new Map(),tangles=new Map();
  let floor=1.e10,lo,closest=1.e10,nearby;
  const tmp=V(),prev=V(),next=V();
  for(let i=0;i<=n;i++){
    const t=i/100.;
    const poses=birds.map((a,j)=>{
      const center=travel(a,t);
      const heading=travel(a,t+.01,next).sub(travel(a,t-.01,prev)).normalize();
      const span=a.scale*scale*.693;
      const half=span*.437;
      if(center.y-span<floor){floor=center.y-span;lo=[j,t];}
      for(const {m,b,name} of rocky){
        if(!b.containsPoint(center))continue;
        ray.set(center,Y);
        const hits=ray.intersectObject(m,false);
        if(hits.length%2===1 && hits[0].distance>.0018){
          if(!land.has(j))land.set(j,{start:t,name});
          land.get(j).end=t;
        }
      }
      return {center,span,half,heading};
    });
    for(let j=0;j<poses.length;j++)for(let k=0;k<j;k++){
      const a=poses[j],b=poses[k];
      const dist=tmp.subVectors(a.center,b.center).length();
      const na=tmp.dot(a.heading)/dist,nb=tmp.dot(b.heading)/dist;
      const radius=(p,dot)=>Math.sqrt((p.span**2)*(1.-dot*dot)+dot*dot*(p.half**2));
      const ratio=dist/(radius(a,na)+radius(b,nb));
      if(ratio<closest){closest=ratio;nearby={j,k,t,dist};}
      if(ratio<.98){
        const id=j+','+k;
        if(!tangles.has(id))tangles.set(id,{t,ratio});
        const c=tangles.get(id);
        if(c.ratio>ratio){c.ratio=ratio;c.t=t;}
      }
    }
  }
  return {key,floor,lo,closest,nearby,land:[...land],tangles:[...tangles]};
}
if(process.argv[1]?.endsWith('survey.mjs')){
  console.log(JSON.stringify([flightCheck('night',1.38),flightCheck('morning',1.451)],null,2));
}
