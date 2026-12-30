import {LinearFilter,FramebufferTexture,HalfFloatType,UnsignedByteType} from 'three';
import {uniform} from './gpu.js';

// Snapshot the current linear HDR buffer at the glass boundary. A copy is
// shared by objects in one optical layer so they never sample themselves.
export class Transmission{
  constructor(stage){
    this.stage=stage;
    this.image=uniform(null);
    this.capture=renderer=>renderer.copyFramebufferToTexture(this.image.value);
  }
  resize(){
    const {size,hdr}=this.stage;
    const w=size.x,h=size.y;
    const old=this.image.value;
    if(old?.image?.width===w&&old.image.height===h)return;
    if(old)old.dispose();
    const t=new FramebufferTexture(w,h);
    t.type=hdr?HalfFloatType:UnsignedByteType;
    t.minFilter=t.magFilter=LinearFilter;
    t.generateMipmaps=false;
    t.needsUpdate=true;
    this.image.value=t;
  }
}
