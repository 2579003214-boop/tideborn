import './geometry-hook.mjs';
import {Raycaster,Mesh,Scene,MeshBasicMaterial,DoubleSide,Matrix3,Triangle} from 'three';
import {V,DEG,prng,cos,sin,clamp,TAU} from '../src/core/motion.js';
import {gate} from './migration.mjs';
import {timeline} from '../src/shots/timeline.js';
import {ISLES,sand,sandHeight} from '../src/land/bathymetry.js';
const {Whale}=await import('../src/creatures/whale.js');
const {reefRock}=await import('../src/land/reef.js');
const whale=new Whale({scene:new Scene(),u:{}},null,.42);
export function shot(t){
  const f=timeline(t);
  whale.update(f);
  if(f.track)f.track(f,{whale});
  return f;
}
export function sounder(){
  const mat=new MeshBasicMaterial({side:DoubleSide});
  const pool=ISLES.map((r,i)=>{
    const o=reefRock(r,mat);
    o.userData.row=i;o.name=r[0]+'.'+i;
    return o;
  });
  const bottom=new Mesh(sand(),mat);
  bottom.name='sand';
  pool.push(bottom);
  for(const mesh of pool){
    mesh.updateMatrixWorld();
    mesh.geometry.computeBoundingBox();
  }
  const line=new Raycaster();
  const matrix=new Matrix3();
  function probe(p,d){
    line.set(p,d);
    const hit=line.intersectObjects(pool,false)[0];
    if(!hit)return null;
    const {point,object,distance}=hit;
    const normal=hit.normal.clone().applyMatrix3(matrix.getNormalMatrix(object.matrixWorld)).normalize();
    return {point,normal,distance,index:object.userData.row??-1,name:object.name};
  }
  function fromAbove(x,z,height=32){return probe(V(x,height,z),V(0,-1,0));}
  function survey(f,u,v){
    const forward=f.at.clone().sub(f.eye).normalize();
    const right=V().crossVectors(forward,f.up).normalize().applyAxisAngle(forward,-f.roll);
    const up=V().crossVectors(right,forward);
    const h=2*Math.tan(.5*f.fov*DEG);
    const dir=forward.addScaledVector(right,2.32*(u-.5)*h).addScaledVector(up,(.5-v)*h).normalize();
    return probe(f.eye.clone(),dir);
  }
  return {pool,probe,fromAbove,survey};
}
export function showGrid(t,xs,ys){
  const {survey}=sounder(),f=shot(t);
  console.log(t,'entry',f.eye.toArray().map(x=>x.toFixed(2)).join(','));
  for(const y of ys){
    const points=xs.map(x=>{
      const o=survey(f,x,y);if(!o)return '---'.padEnd(15);
      const p=o.point;
      return (o.index+' '+p.toArray().map(x=>x.toFixed(1)).join(',')).padEnd(17);
    });
    console.log(y+': '+points.join('  '));
  }
}
if(process.argv[1]?.endsWith('depth-sounder.mjs')){
  showGrid(+process.argv[2]||32.26,[.06,.16,.29,.42,.58,.72,.82,.942],[.12,.333,.59,.711,.831,.93]);
}
