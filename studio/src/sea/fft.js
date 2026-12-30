import {
  DataTexture,RGBAFormat,FloatType,NearestFilter,RepeatWrapping,LinearMipmapLinearFilter,LinearFilter
} from 'three';
import {createTarget,uniforms,Pass} from '../core/gpu.js';
import {V,V2,V4} from '../core/motion.js';
import {BANDS,N,fftInput} from './spectrum.js';
import composeFS from './spectrum.glsl';

const phase=`
uniform sampler2D tOrigin;
uniform sampler2D tField;
uniform float uPhase;
vec2 complex(vec2 a,vec2 b){return vec2(a.x*b.x-a.y*b.y,a.y*b.x+a.x*b.y);}
void main(){
  ivec2 id=ivec2(gl_FragCoord.xy);
  vec4 coeff=texelFetch(tOrigin,id,0);
  vec4 k=texelFetch(tField,id,0);
  // Split frequency and time into binary fractions. The leading
  // product and the first part of 2π are exact over this film's range.
  // Reduce before adding the low bits to preserve capillary phase.
  float w0=floor(k.w*256.)/256.;
  float t0=floor(uPhase*4.)*.25;
  float high=w0*t0;
  float turns=floor(high/TAU);
  float low=(k.w-w0)*t0+k.w*(uPhase-t0);
  float theta=(high-turns*6.28125)+(low-turns*.001935307179586);
  vec2 osc=vec2(cos(theta),sin(theta));
  vec2 h=complex(coeff.xy,osc*vec2(1.,-1.))+complex(coeff.zw,osc);
  vec2 a=complex(h,vec2(1.,k.z));
  vec2 b=complex(h,vec2(-k.y,k.x));
  // Leave room for the very small high-frequency modes in RGBA16F.
  color=vec4(a,b)*1024.;
}`;
const radix=`
uniform sampler2D tWork;
uniform int uHalfWidth;
uniform int uVertical;
void main(){
  ivec2 id=ivec2(gl_FragCoord.xy);
  int bin=(uVertical==1?id.y:id.x)&(2*uHalfWidth-1);
  ivec2 offset=uVertical==1?ivec2(0,uHalfWidth):ivec2(uHalfWidth,0);
  ivec2 lower=id-(bin>=uHalfWidth?offset:ivec2(0));
  float theta=PI*float(bin)/float(uHalfWidth);
  vec4 a=texelFetch(tWork,lower,0);
  vec4 b=texelFetch(tWork,lower+offset,0);
  color=a+b*cos(theta)+b.yxwz*vec4(-1.,1.,-1.,1.)*sin(theta);
}`;

function input(data){
  const texture=new DataTexture(data,3*N,N,RGBAFormat,FloatType);
  texture.minFilter=texture.magFilter=NearestFilter;
  texture.generateMipmaps=false;
  texture.needsUpdate=true;
  return texture;
}
export class WaveTransform {
  constructor(stage) {
    const {u,hdr}=stage;
    this.stage=stage;
    const data=fftInput();
    const period=V(...BANDS.map(q=>q.length));
    const twist=V4(Math.cos(BANDS[1].angle),Math.sin(BANDS[1].angle),
                   Math.cos(BANDS[2].angle),Math.sin(BANDS[2].angle));
    this.step=new Pass('Wave propagation',phase,{...u,...uniforms({
      tOrigin:input(data.h0),tField:input(data.k),uPhase:0
    })});
    this.butterfly=new Pass('Inverse Fourier transform',radix,{...u,...uniforms({
      uHalfWidth:1,uVertical:0,tWork:null
    })});
    this.gather=new Pass('Slopes and breaking crests',composeFS,{...u,...uniforms({
      tWork:null,uPeriod:period,uStrength:V(),uChop:V()
    })});
    this.wave=createTarget(N,N,hdr,false,false,{
      count:4,generateMipmaps:true,minFilter:LinearMipmapLinearFilter,magFilter:LinearFilter,
      wrapS:RepeatWrapping,wrapT:RepeatWrapping
    });
    // Never round at every butterfly when a native Float32 path exists.
    // The final mipmapped field is still RGBA16F for filtered reads.
    this.fullPrecision=stage.renderer.extensions.has('EXT_color_buffer_float');
    const type=this.fullPrecision?{type:FloatType}:{};
    this.src=createTarget(3*N,N,hdr,false,true,type);
    this.dest=createTarget(3*N,N,hdr,false,true,type);
    this.u=uniforms({
      tSwell:this.wave.textures[0],tSea:this.wave.textures[1],
      tSlope:this.wave.textures[2],tFroth:this.wave.textures[3],uPeriod:period,uTwist:twist,
      uWaterTime:0,uWaving:hdr?1:0
    });
  }
  update(f){
    const {renderer:r,hdr}=this.stage;
    const s=f.sea??f.window;
    if(!s)return;
    const u=this.u;
    u.uWaterTime.value=s.time??f.clock;
    if(!hdr || s.fft===false){u.uWaving.value=0;return;}
    u.uWaving.value=1;
    this.step.u.uPhase.value=u.uWaterTime.value;
    this.step.run(r,this.src);
    const pass=this.butterfly;
    let a=this.src,b=this.dest;
    for(let axis=0;axis<=1;axis++){
      pass.u.uVertical.value=axis;
      for(let m=1;m<N;m*=2){
        pass.u.uHalfWidth.value=m;
        pass.u.tWork.value=a.texture;
        pass.run(r,b);
        const t=a;a=b;b=t;
      }
    }
    const gather=this.gather;
    gather.u.tWork.value=a.texture;
    gather.u.uStrength.value.copy(s.strength);
    gather.u.uChop.value.copy(s.chop);
    gather.run(r,this.wave);
  }
}
