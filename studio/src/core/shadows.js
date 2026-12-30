import {Scene, OrthographicCamera, Mesh, DoubleSide, RedFormat, Matrix4} from 'three';
import {createTarget,material} from './gpu.js';

export class ShadowField{
  constructor(stage,size=1536){
    this.stage=stage;
    this.target=createTarget(size,size,false,true,true,{format:RedFormat});
    this.scene=new Scene();
    this.camera=new OrthographicCamera(-10,10,10,-10,.5,96);
    this.members=[];
    stage.u.uShadow.value=this.target.depthTexture;
  }
  register(source,vertex,extra={},fragment='void main(){color=vec4(0.);}'){
    const mat=material('occluder',vertex,fragment,source.material.uniforms,
      {side:DoubleSide,colorWrite:false,...extra});
    const depth=new Mesh(source.geometry,mat);
    depth.matrixAutoUpdate=false;depth.frustumCulled=false;
    this.scene.add(depth);
    this.members.push([source,depth]);
  }
  update(f){
    if(!f.shadow)return;
    const {scene,stage,camera,target}=this;
    let any=false;
    for(const [source,depth] of this.members){
      depth.visible=true;
      for(let obj=source;obj;obj=obj.parent)if(!obj.visible){depth.visible=false;break;}
      if(depth.visible){
        depth.geometry=source.geometry;
        source.updateWorldMatrix(true,false);
        depth.matrix.copy(source.matrixWorld);
        depth.matrixWorldNeedsUpdate=true;
        any=true;
      }
    }
    if(!any)return;
    const d=f.shadowWidth*.5;
    camera.top=camera.right=d;
    camera.bottom=camera.left=-d;
    const distance=Math.max(43,d*1.48);
    camera.far=2.14*distance+4;
    camera.position.copy(f.shadowAt).addScaledVector(stage.u.uSun.value,distance);
    camera.lookAt(f.shadowAt);
    camera.updateMatrixWorld();camera.updateProjectionMatrix();
    stage.u.uLightVP.value.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    stage.u.uCast.value=f.shadowWeight??1;
    if(f.herald&&f.sea)stage.u.uQuillShadow.value.set(1/f.shadowWidth,camera.far-camera.near);
    const r=stage.renderer;
    r.setRenderTarget(target);
    r.clear(false,true,false);
    r.render(scene,camera);
  }
}
