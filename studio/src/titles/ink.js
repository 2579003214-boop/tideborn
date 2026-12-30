import {DataTexture,LinearFilter,RedFormat,Mesh,OneFactor,OneMinusSrcAlphaFactor,CustomBlending,AdditiveBlending} from 'three';
import {V4,prng,ease,cubic} from '../core/motion.js';
import {grid,instances} from '../core/geometry.js';
import {fullscreen,uniforms,material} from '../core/gpu.js';
import {cutLettering} from './contour.js';
import script from './script.glsl';
import dustVS from './dust.vert.glsl';
import dustFS from './dust.frag.glsl';
import ink from './ink.glsl';

export function droplets(z,nx,ny,count=4661){
  const random=prng(911426);
  const aLand=new Float32Array(4*count),aFlow=new Float32Array(4*count);
  for(let i=0;i<count;i++){
    let p,x,y;
    do{
      p=random.int(0,z.length-1);
      x=p%nx;
      y=Math.floor(p/nx);
    }while(z[p]<132);
    const st=(x+random())/nx,v=(y+random())/ny;
    aLand.set([st,v,.321+.419*random(),random(-1,1)],i*4);
    aFlow.set([random(),random(),random(),random()],i*4);
  }
  return instances(grid(1,1),count,{aLand,aFlow});
}
export class Inscription{
  constructor(stage){
    const {z,nx,ny,range}=cutLettering();
    const letters=new DataTexture(z,nx,ny,RedFormat);
    letters.minFilter=letters.magFilter=LinearFilter;
    letters.unpackAlignment=1;
    letters.needsUpdate=true;
    const u={...stage.u,...uniforms({uPen:V4(),uRangeInk:range,tLetters:letters})};
    this.pen=u.uPen.value;
    this.letters=letters;
    const mark=this.mark=fullscreen('Tideborn • inscription',script+ink,u,{
      depthTest:false,depthWrite:false,transparent:true,blending:CustomBlending,
      blendSrc:OneFactor,blendDst:OneMinusSrcAlphaFactor,blendSrcAlpha:OneFactor,blendDstAlpha:OneMinusSrcAlphaFactor
    });
    mark.visible=false;
    mark.renderOrder=86;
    const dust=this.dust=new Mesh(droplets(z,nx,ny),material('Epigraph • condensation',
      script+dustVS,dustFS,u,{transparent:true,depthTest:false,depthWrite:false,blending:AdditiveBlending}));
    dust.visible=false;dust.frustumCulled=false;
    dust.renderOrder=85;
    stage.scene.add(mark,dust);
  }
  update(f){
    const t=f.time;
    const r=f.title??0.;
    this.mark.visible=r>.00001;
    this.dust.visible=t>109.23&&t<111.671;
    this.pen.set(r,t-110.31,.321+.026*ease(110.32,115.419,t),cubic(113.54,114.932,t));
  }
}
