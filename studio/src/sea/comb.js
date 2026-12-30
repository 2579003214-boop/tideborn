import {scalarVolume} from '../core/textures.js';
import scalar from '../core/scalarVolume.glsl';
import {gunzipSync} from 'fflate';
import {V4,cubic,clamp} from '../core/motion.js';
import {fullscreen,uniforms} from '../core/gpu.js';
import {skyLibrary} from '../sky/atmosphere.js';
import waveGL from './wave.glsl';
import brineGL from './brine.glsl';
import {waterOptics} from './dew.js';
import whiskGL from './whisk.glsl';
import binary from '../assets/whisk.bin';

// Surface deflections in the feather tangent frame. Just two adjacent
// scalar volumes reside on the GPU. Seek directly to either one.
export class Comb{
  constructor(bytes=binary,edge=Infinity){
    const src=gunzipSync(bytes);
    const b=src.byteOffset;
    const [id,x,y,z,n]=new Uint32Array(src.buffer,b,5);
    if(id!==0x33524143||Math.min(x,y,z,n)<2)throw Error('羽尖数据损坏');
    const [ox,oy,oz,h,start,dt]=new Float32Array(src.buffer,b+20,6);
    const index=new Uint32Array(src.buffer,b+44,n+1);
    const data=src.subarray(44+4*index.length);
    if(index[n]!==data.length)throw Error('羽尖轨迹不完整');
    const len=x*y*z,target=new Uint8Array(2*len);
    const plane=new Uint8Array(len);
    const ground=Math.round(oy/h);
    for(let i=0;i<y;i++)plane.fill(clamp(128+20*(ground+i+.5),0,255),i*x,(i+1)*x);
    for(let i=1;i<z;i++)plane.copyWithin(i*x*y,0,x*y);
    this.paired=x>edge;
    const texture=scalarVolume(target,x,y,2*z,this.paired);
    Object.assign(this,{x,y,z,n,ox,oy,oz,h,index,start,dt,end:start+(n-1)*dt,data,plane,len,target,texture});
    this.which=[-1,-1];
  }
  fill(frame,slot){
    if(frame===this.which[slot])return;
    const {data:p,index,plane,target,len}=this;
    const base=slot*len;
    target.set(plane,base);
    let j=index[frame],end=index[frame+1];
    while(j<end){
      const begin=base+(p[j]|(p[j+1]<<8)|(p[j+2]<<16)|(p[j+3]<<24));
      const n=p[j+4]+256*p[j+5];
      j+=6;
      target.set(p.subarray(j,j+n),begin);
      j+=n;
    }
    this.which[slot]=frame;
    this.texture.needsUpdate=true;
  }
  sample(time){
    const t=clamp((time-this.start)/this.dt,0,this.n-1);
    const from=Math.min(this.n-2,Math.floor(t));
    this.fill(from,from&1);
    this.fill(from+1,(from+1)&1);
    return from&1?1.-(t-from):t-from;
  }
}

export class FeatherWater{
  constructor(stage,ocean,beads){
    const v=this.field=new Comb(binary,stage.volumeEdge);
    const u=this.u={...ocean.u,...beads.u,...uniforms({
      uQuillOrigin:V4(v.ox,v.oy,v.oz,v.h),
      uQuillExtent:V4(v.h*v.x,v.h*v.y,v.h*v.z,50.),
      uQuillMoment:V4(),tFountain:v.texture
    })};
    const code=['#define QUILL',scalar,skyLibrary,waveGL,brineGL,waterOptics,whiskGL].join('\n');
    const m=this.mesh=fullscreen('Skim the mirror',code,u,
      {depthTest:true,depthWrite:true,defines:v.paired?{PAIRED_X:1}:{}});
    m.renderOrder=-112;
    m.visible=false;
    stage.scene.add(m);
  }
  update(f){
    const w=f.quill,u=this.u,field=this.field;
    this.mesh.visible=!!w&&w.age>=field.start&&w.age<field.end;
    u.uSeam.value.set(0,0,0,0);
    if(!this.mesh.visible)return;
    const key=field.sample(w.age);
    u.uSeam.value.set(w.origin.x,w.origin.z,w.dir.x,w.dir.z);
    u.uPurl.value.set(w.age,w.rings??1);
    const opacity=cubic(field.start,field.start+.052,w.age)*cubic(field.end,field.end-.267,w.age);
    u.uQuillMoment.value.set(key,w.age,w.height??1,opacity);
  }
}
