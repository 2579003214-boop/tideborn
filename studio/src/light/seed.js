import {
  Mesh,Group,DataTexture,RGBAFormat,FloatType,NearestFilter,CustomBlending,DoubleSide,
  OneFactor,OneMinusSrcAlphaFactor,AdditiveBlending
} from 'three';
import {V,V4,prng,clamp,mix,cos,sin,X,Y,Z,TAU} from '../core/motion.js';
import {grid,instances} from '../core/geometry.js';
import {material,uniforms} from '../core/gpu.js';
import germVS from './germ.vert.glsl';
import germFS from './germ.frag.glsl';
import pearlFS from './pearl.glsl';
import trail from './trail.glsl';
import traceVS from './trace.vert.glsl';
import sparksVS from './sparks.vert.glsl';

const header=`
in vec3 vDelight;
in vec2 vUv;
in float vAge;
`;
const traceFS=header+`
void main(){
  float soft=exp(-sq(vUv.y*2.58));
  color=vec4(vDelight*soft,1.);
}
`;
const sparksFS=header+`
void main(){
  float d=dot(vUv,vUv);
  float softness=exp(-d*4.59);
  color=vec4(vDelight*softness,1.);
}
`;
function scatter(n,strand=false){
  const rng=prng(strand?67782:4323);
  const spice=new Float32Array(n*4),root=new Float32Array(n*4);
  for(let j=0;j<4*n;j++){
    root[j]=rng();spice[j]=rng();
  }
  return instances(grid(strand?135:1,1),n,{spice,root});
}
const count=112;
export class Seed {
  constructor(stage){
    const cluster=this.group=new Group();
    cluster.name='The tide';
    const data=this.data=new Float32Array(count*4*3);
    const spine=this.texture=new DataTexture(data,count,3,RGBAFormat,FloatType);
    spine.minFilter=spine.magFilter=NearestFilter;
    const u=this.u={...stage.u,...uniforms({
      uSpine:spine,uLamp:V4(),uPresence:1,uWakeColor:V4(1,1,1,1),uBrush:V4(),uLoose:V4()
    })};
    function draw(name,g,vs,fs,order,options={}){
      const mat=material(name,vs,fs,u,{
        transparent:true,depthWrite:false,side:DoubleSide,forceSinglePass:true,
        blending:AdditiveBlending,...options
      });
      const m=new Mesh(g,mat);
      m.renderOrder=order;
      m.frustumCulled=false;
      cluster.add(m);
      return m;
    }
    this.lamp=draw('The pearl',grid(1,1),germVS,pearlFS+germFS,29,{
      blending:CustomBlending,blendSrc:OneFactor,blendDst:OneMinusSrcAlphaFactor
    });
    // Supply a depth sample for the lens where the luminous solid crosses
    // a distant background. The wide additive halo does not occlude water.
    this.stop=draw('Focus on pearl',grid(1,1),germVS,`
      in vec3 vFocus;
      void main(){
        vec3 D=ray(gl_FragCoord.xy/uScreen);
        vec3 q=vFocus-uEye;
        if(length(D*dot(q,D)-q)>uEmber.w*.976)discard;
        color=vec4(.0);
      }
    `,46,{depthWrite:true,colorWrite:false});
    this.traces=draw('Wakes',scatter(12,true),trail+traceVS,traceFS,27);
    this.sparks=draw('Fragments of light',scatter(2048),trail+sparksVS,sparksFS,28);
    this.samples=Array.from({length:count},()=>V());
    this.sizes=new Float32Array(count);
    stage.scene.add(cluster);
  }
  history(f){
    const h=f.seed;
    const {samples,sizes,data,texture}=this;
    const tail=h.span??1.28;
    let path=h.path;
    for(let i=0;i<count;i++){
      const age=i/(count-1),dt=age*tail;
      let p=path(f.time-dt,age);
      samples[i].copy(p);
      sizes[i]=p.w??h.r??f.ember.w;
    }
    let n=V(0.,0.,1.),b=V(),t=V();
    for(let i=0;i<count;i++){
      const j=4*i;
      t.subVectors(samples[Math.min(i+1,count-1)],samples[Math.max(0,i-1)]);
      if(t.lengthSq()<1.e-14)t.set(0,-1,0);
      else t.normalize();
      if(Math.abs(t.dot(n))>.999)n.copy(Math.abs(t.z)>.93?X:Y);
      b.crossVectors(t,n).normalize();
      n.crossVectors(b,t).normalize();
      samples[i].toArray(data,j);
      data[j+3]=sizes[i];
      n.toArray(data,count*4+j);
      b.toArray(data,count*8+j);
    }
    texture.needsUpdate=true;
  }
  update(f){
    const h=f.seed;
    this.group.visible=!!h;
    if(!h)return;
    const u=this.u;
    const amount=h.alpha??1;
    u.uPresence.value=amount;
    const fade=h.tail??1;
    u.uLamp.value.set((h.light??2.9)*amount,(h.halo??1.75)*amount,h.shell??1,(h.flare??.45)*amount);
    u.uBrush.value.set((h.curl??.398)*fade,(h.sparks??.83)*fade,h.width??1,h.size??1);
    u.uLoose.value.set(h.lift??1.5,h.rate??1,0,0);
    u.uWakeColor.value.set(h.red??1,h.green??1,h.blue??1,1);
    this.sparks.visible=this.traces.visible=!!h.path && fade>.001;
    this.lamp.visible=amount>.001 && f.ember.w>.000001 && h.head!==false;
    this.stop.visible=amount>.41 && this.lamp.visible;
    if(this.sparks.visible)this.history(f);
  }
}
