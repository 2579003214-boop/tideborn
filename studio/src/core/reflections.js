import {Matrix4,Matrix3,PerspectiveCamera,LinearMipmapLinearFilter} from 'three';
import {V,V2,V4} from './motion.js';
import {createTarget,uniforms} from './gpu.js';

const REFLECT_LAYER=3;
export function inMirrorOnly(group){
  group.traverse(item=>{if(item.isMesh||item.isPoints)item.layers.set(REFLECT_LAYER);});
}
const flip=new Matrix4().makeScale(1,-1,1);
export function reflects(group){
  group.traverse(item=>{if(item.isMesh||item.isPoints)item.layers.enable(REFLECT_LAYER);});
}
export class Reflections {
  constructor(stage){
    this.stage=stage;
    this.target=createTarget(2,2,stage.hdr,true,false,{
      generateMipmaps:true,minFilter:LinearMipmapLinearFilter
    });
    this.view=new PerspectiveCamera();
    this.view.matrixAutoUpdate=false;
    this.view.layers.set(REFLECT_LAYER);
    this.mirror=new Matrix4();
    this.u=uniforms({
      tMirror:this.target.texture,tMirrorDepth:this.target.depthTexture,
      uReflectedVP:new Matrix4(),uMirrorEye:V(),uMirror:V4()
    });
  }
  resize(){
    const s=this.stage;
    const ratio=s.quality<.57?.264:s.quality<.84?.397:.571;
    const w=Math.floor(s.size.x*ratio/2)*2;
    const h=Math.floor(s.size.y*ratio/2)*2;
    this.target.setSize(w,h);
    // The sea appears inside the six-direction probe before the planar
    // reflection is drawn. Its shader still binds the depth sampler even
    // with the mirror disabled. Allocate both attachments together now,
    // so the probe cannot upload depth at the previous viewport size.
    s.renderer.initRenderTarget(this.target);
    this.u.uMirror.value.set(w,h,0,1);
  }
  update(f){
    const active=f.sea && f.sea.mirror!==false && (f.coast || f.whale || f.reflect);
    const u=this.u;
    u.uMirror.value.z=active?1:0;
    if(!active)return;
    const {scene,camera:c,renderer:r,u:frame}=this.stage;
    const view=this.view;
    const surf=f.surface;
    const margin=1.248;
    const M=this.mirror.makeScale(1,-1,1);
    M.elements[13]=2*surf;
    view.matrix.multiplyMatrices(M,c.matrixWorld).multiply(flip);
    view.matrixWorldNeedsUpdate=true;
    view.updateMatrixWorld(true);
    view.projectionMatrix.copy(c.projectionMatrix);
    const pe=view.projectionMatrix.elements;
    pe[0]/=margin;pe[5]/=margin;pe[8]/=margin;pe[9]/=-margin;
    view.projectionMatrixInverse.copy(view.projectionMatrix).invert();
    u.uReflectedVP.value.multiplyMatrices(view.projectionMatrix,view.matrixWorldInverse);
    u.uMirror.value.w=margin;
    u.uMirrorEye.value.setFromMatrixPosition(view.matrixWorld);
    const {width,height}=this.target;
    const [w,h]=frame.uScreen.value;
    const lens=frame.uLens.value;
    const opening=lens.x;
    const shift=frame.uBend.value;
    const dx=shift.x,dy=shift.y;
    frame.uScreen.value.set(width,height);
    lens.x=opening*margin;
    shift.set(dx/margin,-dy/margin);
    frame.uEye.value.copy(u.uMirrorEye.value);
    frame.uBasis.value.setFromMatrix4(view.matrixWorld);
    frame.uVP.value.copy(u.uReflectedVP.value);
    frame.uMirroring.value=1;
    r.setRenderTarget(this.target);
    r.setClearAlpha(0);
    r.clear(true,true,false);
    r.render(scene,view);
    r.setClearAlpha(1);
    shift.set(dx,dy);
    lens.x=opening;
    frame.uScreen.value.set(w,h);
    frame.uMirroring.value=0;
    frame.uEye.value.copy(f.eye);
    frame.uBasis.value.setFromMatrix4(c.matrixWorld);
    frame.uVP.value.multiplyMatrices(c.projectionMatrix,c.matrixWorldInverse);
  }
}
