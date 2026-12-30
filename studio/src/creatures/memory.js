import {Mesh,Scene,Camera,DoubleSide,AdditiveBlending} from 'three';
import {V4} from '../core/motion.js';
import {createTarget,material,uniform} from '../core/gpu.js';
import {posture} from './skeleton.js';
import skin from './skinning.glsl';
import boundary from '../sea/boundary.glsl';
import exit from './dewOptics.glsl';
import vertex from './memory.vert.glsl';
import fragment from './memory.frag.glsl';
import marks from './afterglow.vert.glsl';
import afterlight from './afterglow.frag.glsl';

// One return of the original rig, inside the last bead. The projection
// is computed per vertex instead of flattening the animal into a decal.
export class Remembrance{
  constructor(stage,whale,beads){
    this.stage=stage;
    this.whale=whale;
    this.scene=new Scene();
    this.camera=new Camera();
    this.target=createTarget(2,2,stage.hdr,true);
    const u=beads.u;
    this.memory=u.uRemembrance=uniform(V4(0,1,1,1));
    u.tSwimmer=uniform(this.target.texture);
    this.shape=V4();
    const uniformSet={...u,uSkeleton:whale.u.uSkeleton,uShape:uniform(this.shape)};
    const optical=[skin,boundary,exit,''].join('\n');
    const mat=material('Refraction through the last drop',optical+vertex,fragment,uniformSet,{side:DoubleSide});
    this.mesh=new Mesh(whale.body.geometry,mat);
    this.mesh.frustumCulled=false;
    this.scene.add(this.mesh);
    // The exact same bound linework that ran along the flanks in the deep.
    // Only its optical projection and the footprint of a glint have changed.
    this.mapPixel=uniform(2/416);
    const light=material('The old constellations',optical+marks,afterlight,
      {...uniformSet,uMapPixel:this.mapPixel},{side:DoubleSide,transparent:true,depthWrite:false,
        premultipliedAlpha:true,blending:AdditiveBlending,forceSinglePass:true});
    const chart=new Mesh(whale.chart.strokes.geometry,light);
    chart.frustumCulled=false;
    this.mesh.add(chart);
  }
  update(f){
    const w=f.memory;
    const light=this.memory.value;
    light.x=0;
    if(!w)return;
    this.shape.set(f.dew.a,f.dew.b,f.dew.c,f.dew.d);
    light.set(w.alpha,f.dew.stretch??1,w.gold??1,w.glow??1);
    this.whale.rig.solve(posture(f.clock,w));
    const {renderer:r,quality:q}=this.stage;
    const mesh=this.mesh;
    mesh.position.copy(w.position);
    mesh.quaternion.copy(w.rotation);
    mesh.scale.setScalar(w.scale);
    const res=q<.68?256:q<1.021?416:592;
    this.mapPixel.value=2/res;
    this.target.setSize(res,res);
    const opacity=r.getClearAlpha();
    r.setRenderTarget(this.target);
    r.setClearAlpha(0);
    r.clear(true,true,false);
    r.render(this.scene,this.camera);
    r.setClearAlpha(opacity);
  }
}
