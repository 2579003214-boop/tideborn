import {DataTexture,DataUtils,HalfFloatType,RGFormat,LinearFilter} from 'three';
import {gunzipSync} from 'fflate';
import {V4,clamp} from '../core/motion.js';
import packed from '../assets/echo.bin';

export class ResidualWaves{
  constructor(data=packed){
    const bytes=gunzipSync(data);
    const {buffer,byteOffset:b}=bytes;
    const [id,n,m]=new Uint32Array(buffer,b,3);
    if(id!==0x344f4845||bytes.length!==32+4*n*m)throw Error('余波数据损坏');
    const [extent,start,end,rise,slope]=new Float32Array(buffer,b+12,5);
    const values=new Uint16Array(buffer,b+32,2*n*m);
    for(let time=0;time<m;time++){
      const j=2*n*time;
      for(let k=0;k<3;k++){
        for(let a=j+2;a<j+n*2;a++)values[a]+=values[a-2];
      }
    }
    const z=new Float32Array(values.length);
    for(let i=0;i<values.length;i++){
      z[i]=(values[i]-32768)*(i%2?slope:rise)/32766;
      values[i]=DataUtils.toHalfFloat(z[i]);
    }
    const texture=new DataTexture(values,n,m,RGFormat,HalfFloatType);
    texture.minFilter=texture.magFilter=LinearFilter;
    texture.generateMipmaps=false;
    texture.needsUpdate=true;
    Object.assign(this,{texture,n,m,start,end,extent,field:z});
  }
  set(f,u){
    const w=f.sea?.after;
    const mount=u.uCalm.value;
    if(!w){
      mount.set(0,0,1,0);
      u.uReprise.value.set(0,0,0,0);
      return;
    }
    const s=clamp((w.age-this.start)/(this.end-this.start));
    const n=this.n,m=this.m;
    mount.set(w.origin.x,w.origin.z,w.radius,w.alpha);
    u.uLapse.value.set((n-1)/(n*this.extent),.5/n,(s*(m-1)+.5)/m,w.age);
    u.uReprise.value.set(w.blue,w.gold,w.light,w.ring);
  }
}
