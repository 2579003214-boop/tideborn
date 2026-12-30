import {Data3DTexture,RGFormat,UnsignedByteType,LinearFilter} from 'three';
import {gunzipSync} from 'fflate';
import {V4,cubic,clamp} from '../core/motion.js';
import compressed from '../assets/rise.bin';

export class FloodField {
  constructor(data=compressed){
    const bytes=gunzipSync(data);
    const {buffer,byteOffset:b}=bytes;
    const [id,n,m,k]=new Uint32Array(buffer,b,4);
    if(id!==0x32564954||bytes.length!==40+2*n*m*k)throw Error('潮汐数据不完整');
    const [x,z,width,height,start,step]=new Float32Array(buffer,b+16,6);
    const records=bytes.subarray(40);
    const row=n*2;
    for(let i=0;i<k*m;i++){
      const end=row*(i+1);
      for(let j=end-row+2;j<end;j++)records[j]+=records[j-2];
    }
    for(let i=row*m;i<records.length;i++)records[i]+=records[i-row*m];
    this.bounds=V4(x,z,width,height);
    const texture=this.texture=new Data3DTexture(records,n,m,k);
    texture.format=RGFormat;texture.type=UnsignedByteType;
    texture.minFilter=texture.magFilter=LinearFilter;
    texture.unpackAlignment=1;
    texture.needsUpdate=true;
    Object.assign(this,{k,n,m,start,step,end:start+(k-1)*step,records});
  }
  set(frame,u){
    const t=frame.breach?.time;
    if(t==null){u.set(0,0,0,0);return;}
    const y=clamp((t-this.start)/this.step,0,this.k-1);
    const envelope=cubic(this.start-.136,this.start+.052,t)*cubic(this.end+.21,this.end-.35,t);
    u.set(envelope*(frame.breach.wave??1),(y+.5)/this.k,t,frame.breach.froth??1);
  }
}
