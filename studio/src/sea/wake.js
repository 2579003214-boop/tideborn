import {Mesh,DoubleSide,AdditiveBlending,DataTexture,RGBAFormat,FloatType,NearestFilter} from 'three';
import {V,V4,clamp,cubic,prng} from '../core/motion.js';
import {grid,instances} from '../core/geometry.js';
import {material,uniforms} from '../core/gpu.js';
import {Vortices} from './vortices.js';
import spiral from './wake.glsl';
import threadVS from './swept.vert.glsl';
import fleckVS from './wakeFleck.vert.glsl';

const strandFS=`
in vec2 vSprite;
in vec3 vLight;
void main(){
  float a=g(vSprite.y*2.167);
  color=vec4(vLight*a,1.);
}
`;
const fleckFS=`
in vec2 vSprite;
in vec3 vLight;
void main(){
  float r=dot(vSprite,vSprite);
  if(r>1.)discard;
  float a=.73*exp(-9.*r)+.271*exp(-2.97*r);
  color=vec4(vLight*a,1.);
}
`;
function flow(n,arc){
  const rng=prng(arc?136763:818341);
  const a=new Float32Array(n*4),b=new Float32Array(n*4);
  for(let i=0;i<n;i++){
    const k=4*i;
    a[k]=arc?i%7:rng.pick([0,0,1,1,2,2,3,3,4,5,6]);
    a[k+1]=rng();a[k+2]=rng();a[k+3]=rng();
    b[k]=rng();b[k+1]=rng();b[k+2]=rng();b[k+3]=rng();
  }
  return instances(grid(arc?153:1,1),n,{aVortex:a,aDrift:b});
}
export class Wake {
  constructor(stage){
    const sheet=this.vortices=new Vortices();
    const {m,k,hz}=sheet.field;
    const tex=this.fields=new DataTexture(sheet.lines,k,3*m,RGBAFormat,FloatType);
    tex.minFilter=tex.magFilter=NearestFilter;
    const u=this.u={...stage.u,...uniforms({uWakes:tex,uFoil:V4(hz,(k-1)/hz,0,0),uTrailing:V4()})};
    function put(g,vs,fs,name,order){
      const mat=material(name,spiral+vs,fs,u,{side:DoubleSide,forceSinglePass:true,
        transparent:true,depthWrite:false,blending:AdditiveBlending});
      const mesh=new Mesh(g,mat);
      mesh.name=name;
      mesh.visible=false;
      mesh.frustumCulled=false;
      mesh.renderOrder=order;
      stage.scene.add(mesh);
      return mesh;
    }
    this.threads=put(flow(91,true),threadVS,strandFS,'Tip vortices',19);
    this.flecks=put(flow(23812,false),fleckVS,fleckFS,'Afterglow',20);
    this.stage=stage;
  }
  update(f){
    const w=f.wake;
    this.threads.visible=!!w&&(w.thread??1)>.001;
    this.flecks.visible=!!w&&(w.fleck??1)>.001;
    if(w){
      this.vortices.update(f.time,w.offset);
      this.fields.needsUpdate=true;
      this.u.uTrailing.value.set(w.thread??1,w.fleck??1,w.width??1,w.warm??1);
      this.flecks.geometry.instanceCount=Math.round(23812*clamp(this.stage.quality,.681,1));
    }
  }
}
