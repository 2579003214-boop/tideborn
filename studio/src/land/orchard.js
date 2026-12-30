import {Mesh,DoubleSide,DynamicDrawUsage} from 'three';
import {V,Q,abs,clamp,max,min} from '../core/motion.js';
import {instances} from '../core/geometry.js';
import {material} from '../core/gpu.js';
import {settlement,skeletons,coralMesh} from './fan.js';
import vertex from './coral.vert.glsl';
import frag from './coral.frag.glsl';

const keys=['aRoot','aTilt','aPolyp'];
class Grove{
  constructor(stage,shape,mat,high,limit){
    const attr=Object.fromEntries(keys.map(k=>[k,new Float32Array(4*limit)]));
    const g=this.g=instances(coralMesh(shape,high),limit,attr);
    g.instanceCount=0;
    for(const key of keys)g.attributes[key].setUsage(DynamicDrawUsage);
    this.mesh=new Mesh(g,mat);
    this.mesh.name='Arboretum';
    this.mesh.visible=false;this.mesh.frustumCulled=false;
    this.n=0;
    stage.scene.add(this.mesh);
  }
  add(p,h,q,color,glow,phase,flex){
    const a=this.g.attributes,i=this.n++;
    a.aRoot.setXYZW(i,p.x,p.y,p.z,h);
    a.aTilt.setXYZW(i,q.x,q.y,q.z,q.w);
    a.aPolyp.setXYZW(i,color,glow,phase,flex);
  }
  commit(){
    const {g,n,mesh}=this;
    g.instanceCount=n;mesh.visible=n>0;
    if(n)for(const k of keys){
      const a=g.attributes[k];
      a.clearUpdateRanges();a.addUpdateRange(0,n*4);a.needsUpdate=true;
    }
    this.n=0;
  }
}
export function placements(){
  const group=[],s=settlement;
  for(let i=0;i<s.length;i+=13){
    const p=V().fromArray(s,i+1);
    const q=Q().fromArray(s,i+5);
    const h=s[i+4];
    const center=V(0,.5*h,0).applyQuaternion(q).add(p);
    group.push({type:s[i],p,h,q,center,color:s[i+9],glow:s[i+10],phase:s[i+11],flex:s[i+12]});
  }
  return group;
}
const local=V();
export class Orchard{
  constructor(stage,light){
    this.stage=stage;
    const mat=material('Corallium',vertex,frag,{...stage.u,uReef:light},{side:DoubleSide});
    const plan=this.instances=placements();
    this.trees=skeletons().map((s,i)=>{
      const count=plan.filter(p=>p.type===i).length;
      return [new Grove(stage,s,mat,false,count),new Grove(stage,s,mat,true,count)];
    });
    this.active=false;
  }
  update(f){
    if(!f.reef&&!this.active)return;
    const density=f.reef?.flowers??1;
    this.active=!!f.reef&&density>0;
    if(this.active){
      const {stage}=this;
      const m=stage.u.uBasis.value.elements;
      const h=stage.u.uLens.value.x,r=stage.u.uLens.value.y;
      for(const a of this.instances){
        local.subVectors(a.center,f.eye);
        const {x,y,z}=local;
        const v=-m[6]*x-m[7]*y-m[8]*z;
        const d=v*h,size=a.h*1.294;
        if(v<-.83*a.h||v>48||abs(x*m[0]+y*m[1]+z*m[2])>r*d+size*1.32||
          abs(x*m[3]+y*m[4]+z*m[5])>d+size)continue;
        const height=a.h/max(.02,2*d);
        if(height*stage.quality<.013 || a.h<.4&&density<.69)continue;
        const g=this.trees[a.type][height*stage.quality>.157?1:0];
        g.add(a.p,a.h,a.q,a.color,a.glow,a.phase,a.flex);
      }
    }
    for(const pair of this.trees)for(const tree of pair)tree.commit();
  }
}
