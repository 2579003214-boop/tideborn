import {Mesh,DoubleSide,AdditiveBlending} from 'three';
import {V,V4,clamp,ease,cubic,gauss,sin} from '../core/motion.js';
import {material,uniforms} from '../core/gpu.js';
import {goldLeaf} from './goldbeater.js';
import {Skeleton} from './skeleton.js';
import {airShape} from './airShape.js';
import skinning from './skinning.glsl';
import leafVS from './phoenix.vert.glsl';
import leafFS from './phoenix.frag.glsl';
import silkVS from './silkwake.vert.glsl';
import silkFS from './silkwake.frag.glsl';

export class CoatOfLight{
  constructor(stage,whale){
    this.rig=new Skeleton();
    this.u=uniforms({uSkeleton:this.rig.texture,uFlight:V4(),uGoldLeaf:V4(1,1,1,1)});
    const finish={transparent:true,side:DoubleSide,blending:AdditiveBlending,forceSinglePass:true,depthWrite:false};
    const mesh=this.mesh=new Mesh(goldLeaf(whale),material('Gilt • airborne',skinning+leafVS,leafFS,{...stage.u,...this.u},finish));
    mesh.visible=false;
    mesh.frustumCulled=false;
    mesh.renderOrder=17;
    const strands=this.strands=new Mesh(whale.chart.strokes.geometry,
      material('Currents • broken silk',skinning+silkVS,silkFS,{...stage.u,...this.u},finish));
    strands.visible=false;strands.frustumCulled=false;strands.renderOrder=18;
    mesh.add(strands);
    stage.scene.add(mesh);
  }
  update(f){
    const w=f.whale;
    const mesh=this.mesh;
    const s=w?.moult??-1;
    mesh.visible=s>.004&&s<7.357;
    if(!mesh.visible)return;
    this.strands.visible=s>3.342&&s<6.68;
    const {rotation,scale,gather}=airShape(this.rig,s,w);
    mesh.position.copy(w.position);
    mesh.quaternion.copy(rotation);
    this.u.uFlight.value.set(s,scale,gather,0);
    this.u.uGoldLeaf.value.copy(f.leaf);
  }
}
