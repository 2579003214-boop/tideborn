import {
  DataTexture,HalfFloatType,RGBAFormat,LinearFilter,ClampToEdgeWrapping,DataUtils,
  Mesh, DoubleSide,Matrix4,Matrix3,Group
} from 'three';
import {V,V2,V4,TAU,PI,cos,sin,clamp,cubic} from '../core/motion.js';
import {material,uniforms} from '../core/gpu.js';
import {grid,attribute,join} from '../core/geometry.js';
import {globeCenter} from './landmarks.js';
import {eyeU,eyeV,hidePoint,mouth,pleatMask} from './anatomy.js';
import skinning from './skinning.glsl';
import lidsVS from './lid.vert.glsl';
import lensVS from './iris.vert.glsl';
import irisFS from './iris.frag.glsl';
import skinFS from './whale.frag.glsl';
import angular from '../sky/domain.glsl';
import hatch from './hatching.glsl';

// Local depth of the elliptical socket, shared by both sides. Sample the
// actual loft instead of approximating it by a tangent plane. Grid coordinates
// are in metres relative to the centre of the globe.
function orbitField() {
  const n=160, samples=new Uint16Array(4*n*n),p=V();
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const x=(i+.5)/n-.5, y=(j+.5)/n-.5;
    const u=eyeU-x/16;
    let v=eyeV-y/8.5;
    for(let q=0;q<4;q++){
      hidePoint(u,v,p);
      v+=(p.y-globeCenter.y-y)/8.4;
    }
    const k=(i+j*n)*4;
    samples[k]=DataUtils.toHalfFloat(p.z-globeCenter.z);
    samples[k+1]=DataUtils.toHalfFloat(v-eyeV);
    samples[k+2]=DataUtils.toHalfFloat(mouth(u)-eyeV);
    samples[k+3]=DataUtils.toHalfFloat(pleatMask(u,v));
  }
  const texture=new DataTexture(samples,n,n,RGBAFormat,HalfFloatType);
  texture.magFilter=texture.minFilter=LinearFilter;
  texture.wrapS=texture.wrapT=ClampToEdgeWrapping;
  texture.needsUpdate=true;
  return texture;
}
function layers(nx,ny,reverse){
  const list=[];
  for(const side of [-1,1]){
    const g=grid(nx,ny,(p,u,v)=>p.set(u,v,side),side>0?reverse:!reverse);
    list.push(g);
  }
  return join(list);
}
export function addEye(whale){
  const eye={...whale.u,...uniforms({
    uSocket:orbitField(),uGlobe:globeCenter,uLook:V2(),uCuriosity:0,uGlint:0,uTouch:-8
  })};
  const lidGeometry=layers(156,39,true);
  const corneaGeometry=layers(112,31,true);
  const lid=new Mesh(lidGeometry,material('palpebrae',skinning+'\n'+lidsVS,angular+hatch+skinFS,eye,{side:DoubleSide}));
  const lens=new Mesh(corneaGeometry,material('hyaline lens',skinning+'\n'+lensVS,hatch+irisFS,eye,{side:DoubleSide}));
  lens.frustumCulled=lid.frustumCulled=false;
  lens.name='Golden iris';lid.name='Upper and lower eyelid';
  whale.group.add(lid,lens);
  whale.eye={lid,lens,uniforms:eye};
}
export function flexEye(whale,w){
  const {lens,lid,uniforms:u}=whale.eye;
  const open=clamp((w.lid??1)*(1-(w.blink??0)));
  lens.visible=open>.004;
  lid.visible=true;
  u.uEyelid.value=open;
  u.uCuriosity.value=w.curiosity??.61;
  u.uGlint.value=w.glint??.15;
  u.uTouch.value=w.touch??-8;
  u.uLook.value.set(w.lookX??0,w.lookY??0);
}
