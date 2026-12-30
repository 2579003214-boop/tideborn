import {Mesh,DoubleSide,DynamicDrawUsage} from 'three';
import {grid,instances} from '../core/geometry.js';
import {V2,V4} from '../core/motion.js';
import {material,uniforms} from '../core/gpu.js';
import pearl from '../light/pearl.glsl';
import crystal from './crystal.glsl';
import refraction from './refraction.glsl';
import dropVS from './drop.vert.glsl';
import dropFS from './drop.frag.glsl';
import ligament from './ligament.glsl';
import boundary from './boundary.glsl';

export const waterOptics=pearl+'\n'+crystal+'\n';
export const orbOptics=waterOptics+refraction+'\n';

const attributes=['aDew','aState','aStrain'];
export class Beads{
  constructor(stage,env){
    const u=this.u={...stage.u,...env.u,...uniforms({
      uGem:V4(),uHeart:V4(),uGlass:V4(),uTouch:V4(),uShiver:V4(),uPole:V4(),uSuture:V4(),uLean:V2(),
      uThreads:new Float32Array(40*4),uFilaments:0
    })};
    const limit=this.capacity=396;
    const g=instances(grid(1,1),limit,
      Object.fromEntries(attributes.map(k=>[k,new Float32Array(limit*4)])));
    for(const name of attributes)g.attributes[name].setUsage(DynamicDrawUsage);
    const shade=material('A world in a drop',dropVS,orbOptics+boundary+'\n'+dropFS+'\n'+ligament,u,{side:DoubleSide});
    this.beads=new Mesh(g,shade);
    this.beads.frustumCulled=false;
    this.beads.visible=false;
    this.beads.renderOrder=-91;
    stage.scene.add(this.beads);
    this.n=0;
  }
  place(x,y,z,radius,stretch=1,a=0,b=0,c=0,d=0,light=.0,hero=0){
    if(radius<.0000001||this.n>=this.capacity || !Number.isFinite(radius))return;
    const a0=this.beads.geometry.attributes;
    const i=this.n++;
    a0.aDew.setXYZW(i,x,y,z,radius);
    a0.aState.setXYZW(i,stretch,a,b,hero);
    a0.aStrain.setXYZW(i,c,d,0,light);
  }
  update(f,carrier){
    const g=this.beads.geometry;
    this.n=0;
    const dew=f.dew;
    if(dew){
      const center=dew.center;
      const r=dew.radius;
      const u=this.u;
      u.uGem.value.set(center.x,center.y,center.z,r);
      u.uGlass.value.copy(dew.glass);
      u.uHeart.value.copy(dew.heart);
      if(dew.touch)u.uTouch.value.copy(dew.touch);
      else u.uTouch.value.set(1,0,0,0);
      if(dew.shiver)u.uShiver.value.copy(dew.shiver);
      else u.uShiver.value.set(0,0,0,0);
      u.uFilaments.value=dew.threadLight??0;
      if(dew.drawThreads)dew.drawThreads(u.uThreads.value,dew,f);
      const neck=dew.ligament;
      if(neck){
        u.uPole.value.set(neck.v.x,neck.v.y,neck.v.z,neck.base);
        u.uLean.value.set(neck.tiltX,neck.tiltZ);
        u.uSuture.value.set(neck.span,neck.radius,neck.part,neck.recoil);
      }else u.uLean.value.set(0,0);
      if(dew.visible!==false){
        this.place(center.x,center.y,center.z,r,dew.stretch??1,
          dew.a??0,dew.b??0,dew.c??0,dew.d??0,0,neck?2:1);
      }
      if(dew.extras)dew.extras(this,f);
      if(dew.low)carrier?.moisture(this,f);
    }
    this.beads.visible=this.n>0;
    g.instanceCount=this.n;
    for(const name of attributes){
      const attr=g.attributes[name];
      attr.clearUpdateRanges();
      if(this.n){
        attr.addUpdateRange(0,this.n*4);
        attr.needsUpdate=true;
      }
    }
  }
}
