import {DataTexture,RGBAIntegerFormat,ShortType,NearestFilter} from 'three';
import {gunzipSync} from 'fflate';
import compressed from '../assets/showers.bin';

export const STRIDE=2048;
export class Parcels {
  constructor(data=compressed){
    const raw=gunzipSync(data);
    const {buffer,byteOffset:b}=raw;
    const [magic,num,samples,escapes,last,grid]=new Uint32Array(buffer,b,6);
    const [start,step,dx,end]=new Float32Array(buffer,b+24,4);
    if(magic!==0x33414753||raw.length!==40+num*14+2*escapes+5*samples||!num||grid<1)
      throw Error('水幕轨迹损坏');
    const begin=raw.subarray(40,40+num);
    const lengths=raw.subarray(40+num,40+num*2);
    const init=new Int16Array(buffer,b+40+num*2,num*6+escapes);
    const a0=40+num*14+2*escapes;
    const dd=new Int8Array(buffer,b+a0,samples*3);
    const d=raw.subarray(a0+3*samples,a0+4*samples);
    const n=raw.subarray(a0+4*samples);
    const rows=Math.ceil(samples/STRIDE);
    const xyz=new Int16Array(rows*STRIDE*4);
    const tracks=new Float32Array(num*4);
    let escape=num*6;
    for(let axis=0;axis<3;axis++){
      let ptr=0;
      for(let i=0;i<num;i++){
        let p=init[axis*num+i], v=init[(axis+3)*num+i];
        if(axis===0){
          tracks[i*4]=ptr;
          tracks[i*4+1]=begin[i];
          tracks[i*4+2]=lengths[i];
          tracks[i*4+3]=i;
        }
        const first=ptr,end=first+lengths[i];
        for(;ptr<end;ptr++){
          const a=dd[axis*samples+ptr];
          v+=a===-128?init[escape++]:a;
          if(ptr!==first)p+=v;
          xyz[4*ptr+axis]=p;
        }
      }
      if(ptr!==samples)throw Error('水幕轨迹长度错误');
    }
    if(escape!==init.length)throw Error('水幕关键点缺失');
    for(let i=0;i<samples;i++)xyz[4*i+3]=n[i]*256+d[i];
    const texture=new DataTexture(xyz,STRIDE,rows,RGBAIntegerFormat,ShortType);
    texture.internalFormat='RGBA16I';
    texture.minFilter=texture.magFilter=NearestFilter;
    texture.generateMipmaps=false;
    texture.needsUpdate=true;
    Object.assign(this,{start,end,step,dx,grid,last,num,samples,tracks,xyz,texture});
    // At most one strip is resident in the vertex stream. Pad the active
    // list for delayed trails. Stable ordinal numbers preserve the random seed.
    this.visible=new Float32Array(num*4);
    this.cut=-99;
    this.count=0;
  }
  select(t){
    const knot=(t-this.start)/this.step;
    const cut=Math.floor(knot);
    if(cut===this.cut)return false;
    const {tracks,visible}=this;
    let n=0;
    for(let i=0;i<tracks.length;i+=4){
      const birth=tracks[i+1];
      if(cut+1<birth||cut>birth+tracks[i+2]+19)continue;
      visible[n++]=tracks[i];visible[n++]=birth;
      visible[n++]=tracks[i+2];visible[n++]=tracks[i+3];
    }
    this.count=n/4;
    this.cut=cut;
    return true;
  }
}
