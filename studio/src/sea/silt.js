import {Mesh,AdditiveBlending,NormalBlending,CustomBlending,OneFactor,OneMinusSrcAlphaFactor} from 'three';
import {V,V4,prng,clamp,mix} from '../core/motion.js';
import {material,uniforms} from '../core/gpu.js';
import {grid,instances} from '../core/geometry.js';
import moteVS from './silt.vert.glsl';
import moteFS from './silt.frag.glsl';

function flurry(count){
  const rng=prng(305983),seeds=new Float32Array(count*4),attributes=new Float32Array(count*4);
  for(let i=0;i<count;i++){
    const j=i*4;
    seeds[j]=rng();seeds[j+1]=rng();seeds[j+2]=rng();
    seeds[j+3]=rng();
    attributes[j]=rng();attributes[j+1]=rng();attributes[j+2]=rng();attributes[j+3]=rng();
  }
  return instances(grid(1,1),count,{spark:seeds,mote:attributes});
}
class SiltLayer {
  constructor(stage,geometry,count,order){
    this.stage=stage;
    this.u={...stage.u,...uniforms({
      uTide:V4(), uCurrent:V4(), uDust:V4(), uFlakes:V4(),uLayerWeight:1,uNearMote:0
    })};
    this.mesh=new Mesh(geometry,material('phosphorescence',moteVS,moteFS,this.u,{
      transparent:true,depthWrite:false,blending:CustomBlending,
      blendSrc:OneFactor,blendDst:OneMinusSrcAlphaFactor
    }));
    this.mesh.frustumCulled=false;
    this.mesh.renderOrder=24+order*.02;
    this.count=count;
    stage.scene.add(this.mesh);
  }
  update(p){
    this.mesh.visible=!!p&&(p.weight??1)>.001;
    if(!this.mesh.visible)return;
    const {u,stage,mesh,count}=this;
    u.uTide.value.set(p.scale??1,p.light??1,p.warm??.13,p.drift??1);
    u.uLayerWeight.value=p.weight??1;
    u.uNearMote.value=p.near??0;
    u.uCurrent.value.set(p.x??0,p.y??0,p.z??0,p.drop??1);
    u.uDust.value.set(p.size??1,p.focus??1,p.clumps??1,p.shutter??.68);
    u.uFlakes.value.set(p.vx??0,p.vy??0,p.vz??0,p.glint??1);
    mesh.geometry.instanceCount=Math.round(count*clamp(p.density??.83)*mix(.68,1,clamp(stage.quality)));
  }
}

export class Silt{
  constructor(stage){
    const count=30000;
    const primary=flurry(count);
    const twin=instances(primary,count);
    this.layers=[new SiltLayer(stage,primary,count,0),new SiltLayer(stage,twin,count,1)];
    this.mesh=this.layers[0].mesh;
  }
  update(f){
    const p=f.plankton;
    this.layers[0].update(p);
    this.layers[1].update(p?.second);
  }
}
