import {
  WebGLCubeRenderTarget,HalfFloatType,UnsignedByteType,LinearFilter,LinearMipmapLinearFilter,
  PerspectiveCamera,RGBAFormat,NoColorSpace
} from 'three';
import {V,V2,V4,PI} from '../core/motion.js';
import {grid} from '../core/geometry.js';
import {uniforms,rememberTarget} from '../core/gpu.js';

const PROBE=5;
const ORIENTATIONS=[
  [V(1,0,0),V(0,-1,0)], [V(-1,0,0),V(0,-1,0)],
  [V(0,1,0),V(0,0,1)], [V(0,-1,0),V(0,0,-1)],
  [V(0,0,1),V(0,-1,0)], [V(0,0,-1),V(0,-1,0)]
];
const target=V();
// A live, omnidirectional incident radiance probe for refractive objects.
// Only the environment participates. Never sample a droplet from itself.
export class PoolLight {
  constructor(stage,sky,coast,ocean){
    this.stage=stage;
    this.sky=sky;
    this.ocean=ocean;
    this.coast=coast;
    this.view=new PerspectiveCamera(90,1,.012,2150);
    this.view.layers.set(PROBE);
    this.cube=rememberTarget(new WebGLCubeRenderTarget(8,{
      format:RGBAFormat,type:stage.hdr?HalfFloatType:UnsignedByteType,
      generateMipmaps:true,minFilter:LinearMipmapLinearFilter,magFilter:LinearFilter,
      depthBuffer:true,stencilBuffer:false,colorSpace:NoColorSpace
    }));
    this.ring=grid(164,81);
    for(const g of [sky.dome,coast.group,ocean.mesh]){
      g.traverse(o=>{if(o.isMesh)o.layers.enable(PROBE);});
    }
    this.u=uniforms({tGlobe:this.cube.texture,uGlobeSize:8});
    this.eye=V();
    this.size=V2();
    this.lens=V4();
    this.bend=V2();
    this.domain=V4();
    this.heading=V2();
  }
  resize(){
    const {quality:q,size}=this.stage;
    const n=q<.5?128:q<.77?192:q<1.09?288:size.x>1680?448:352;
    if(n!==this.cube.width){
      this.cube.setSize(n,n);
      for(const face of this.cube.texture.image){face.width=n;face.height=n;}
    }
    this.u.uGlobeSize.value=n;
  }
  update(f){
    const p=f.probe;
    if(!p)return;
    const {cube,view,stage,ocean,coast}=this;
    const {camera,renderer:r,scene,u}=stage;
    const sea=ocean.u;
    const original=ocean.mesh.geometry;
    const mirror=sea.uMirror.value.z;
    const cutout=sea.uSurge.value.z;
    // The telephoto field belongs to the main view only. Every cube
    // face must look up its own direction in the angular panorama.
    const zoom=this.sky.dome.material.uniforms.uTelephoto;
    const focused=zoom.value;
    const power=u.uPower.value;
    this.eye.copy(u.uEye.value);this.size.copy(u.uScreen.value);this.lens.copy(u.uLens.value);
    this.bend.copy(u.uBend.value);
    this.domain.copy(sea.uDomain.value);
    this.heading.copy(sea.uHeading.value);
    u.uScreen.value.set(cube.width,cube.width);
    u.uEye.value.copy(p);
    u.uLens.value.set(1,1,view.near,view.far);
    u.uBend.value.set(0,0);
    u.uPower.value=0;
    ocean.mesh.geometry=this.ring;
    sea.uMirror.value.z=0;
    sea.uSurge.value.z=0;
    sea.uHeading.value.set(0,-1);
    sea.uDomain.value.set(.114,Math.log(1.+1710/.114),PI,.038);
    view.position.copy(p);
    coast.probe(true);
    try {
      zoom.value=0;
      for(let i=0;i<6;i++){
        cube.texture.generateMipmaps=i===5;
        const [dir,up]=ORIENTATIONS[i];
        view.up.copy(up);
        view.lookAt(target.copy(p).add(dir));
        view.updateMatrixWorld(true);
        u.uBasis.value.setFromMatrix4(view.matrixWorld);
        u.uVP.value.multiplyMatrices(view.projectionMatrix,view.matrixWorldInverse);
        r.setRenderTarget(cube,i);
        r.clear(true,true,false);
        r.render(scene,view);
      }
    }finally{
      zoom.value=focused;
      cube.texture.generateMipmaps=true;
      coast.probe(false);
      sea.uDomain.value.copy(this.domain);
      sea.uHeading.value.copy(this.heading);
      sea.uMirror.value.z=mirror;
      sea.uSurge.value.z=cutout;
      ocean.mesh.geometry=original;
      u.uScreen.value.copy(this.size);
      u.uLens.value.copy(this.lens);
      u.uBend.value.copy(this.bend);
      u.uEye.value.copy(this.eye);
      u.uPower.value=power;
      u.uBasis.value.setFromMatrix4(camera.matrixWorld);
      u.uVP.value.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    }
  }
}
