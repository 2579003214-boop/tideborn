import {
  WebGLRenderer, WebGLRenderTarget, DepthTexture, UnsignedIntType, UnsignedByteType,
  HalfFloatType, LinearFilter, NearestFilter, ClampToEdgeWrapping, NoColorSpace, RGBAFormat,
  Scene, Mesh, Camera, PerspectiveCamera, OrthographicCamera, RawShaderMaterial, BufferGeometry,
  BufferAttribute, NoBlending, DoubleSide, Vector2, Vector3, Vector4, Matrix3, Matrix4,
  GLSL3, Color, BasicDepthPacking
} from 'three';
import {V,V2,V4,clamp,mix,DEG} from './motion.js';
import {randomTexture, ditherTexture, emptyVolume} from './textures.js';
import common from './common.glsl';
import media from '../sea/scattering.glsl';

export const ASPECT=2.32;
export const uniform=value=>({value});
export function uniforms(values) {
  return Object.fromEntries(Object.entries(values).map(([k,v])=>[k,{value:v}]));
}
// Collect program definitions at construction time. A number of the
// materials live in separate passes or exist only in reflected views.
// A single parallel compilation also warms those invisible branches.
let collecting=null;
export function rememberTarget(target){
  collecting?.targets.add(target);
  return target;
}
export function collectPrograms(create){
  const rack=new Set(),targets=new Set(),previous=collecting;
  collecting={rack,targets};
  try{
    const film=create();
    const release=()=>{
      // Remove disposal listeners while they still refer to this context.
      // CPU buffers stay alive. Three uploads them again when recompiled.
      const images=new Set(),meshes=new Set([triangle]);
      for(const target of targets)target.dispose();
      for(const m of rack){
        for(const {value:t} of Object.values(m.uniforms))
          if(t?.isTexture&&!t.isRenderTargetTexture)images.add(t);
        m.dispose();
      }
      for(const t of images)t.dispose();
      film.stage.scene.traverse(obj=>{if(obj.geometry)meshes.add(obj.geometry);});
      for(const g of meshes)g.dispose();
    };
    return {film,release,compile:async()=>{
      const {renderer,camera}=film.stage;
      const library=new Scene();
      for(const m of rack)library.add(new Mesh(triangle,m));
      try{await renderer.compileAsync(library,camera);}
      finally{library.clear();}
    }};
  }finally{collecting=previous;}
}
const vertexBase=`
uniform mat4 modelMatrix;
uniform mat4 modelViewMatrix;
uniform mat4 projectionMatrix;
uniform mat4 viewMatrix;
uniform mat3 normalMatrix;
in vec3 position;
in vec3 normal;
in vec2 uv;
`;
export function material(name,vertex,fragment,u,settings={}) {
  const m=new RawShaderMaterial({
    name,glslVersion:GLSL3,
    uniforms:u,
    vertexShader:common+vertexBase+vertex,
    fragmentShader:common+'\nlayout(location=0) out vec4 color;\n'+media+fragment,
    ...settings
  });
  collecting?.rack.add(m);
  return m;
}
const fullVertex=`
out vec2 vUv;
void main(){
  vUv=position.xy*.5+.5;
  gl_Position=vec4(position.xy,1.,1.);
}
`;
const triangle=new BufferGeometry();
triangle.setAttribute('position',new BufferAttribute(new Float32Array([-1,-1,0,3,-1,0,-1,3,0]),3));

export function fullscreen(name,fragment,u,options={}){
  const mat=material(name,fullVertex,'\nin vec2 vUv;\n'+fragment,u,{
    depthWrite:false,depthTest:false,blending:NoBlending,...options
  });
  const quad=new Mesh(triangle,mat);
  quad.frustumCulled=false;
  quad.name=name;
  quad.renderOrder=-1000;
  return quad;
}
export class Pass{
  constructor(name,fragment,u,options={}){
    this.scene=new Scene();
    this.camera=new Camera();
    this.quad=fullscreen(name,fragment,u,options);
    this.scene.add(this.quad);
    this.mat=this.quad.material;
    this.u=u;
  }
  run(renderer,target=null){
    renderer.setRenderTarget(target);
    renderer.render(this.scene,this.camera);
  }
}
export function createTarget(w=2,h=2,hdr=true,depth=false,nearest=false,options={}){
  const tex=new WebGLRenderTarget(w,h,{
    type:hdr?HalfFloatType:UnsignedByteType,format:RGBAFormat,colorSpace:NoColorSpace,
    minFilter:nearest?NearestFilter:LinearFilter,magFilter:nearest?NearestFilter:LinearFilter,
    wrapS:ClampToEdgeWrapping,wrapT:ClampToEdgeWrapping,
    depthBuffer:depth,stencilBuffer:false,generateMipmaps:false,...options
  });
  if(depth){
    tex.depthTexture=new DepthTexture(w,h,UnsignedIntType);
    tex.depthTexture.minFilter=tex.depthTexture.magFilter=NearestFilter;
  }
  return rememberTarget(tex);
}

// Both ends of an exposure use the actual animated optical gate. This
// also covers camera roll and off-axis composition in long-lens shots.
export function placeCamera(camera,f){
  camera.position.copy(f.eye);
  camera.up.copy(f.up);
  camera.lookAt(f.at);
  camera.rotateZ(f.roll);
  camera.fov=f.fov;camera.near=f.near;camera.far=f.far;
  camera.updateProjectionMatrix();
  if(f.shiftX||f.shiftY){
    camera.projectionMatrix.elements[8]=f.shiftX;
    camera.projectionMatrix.elements[9]=f.shiftY;
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
  }
  camera.updateMatrixWorld();
}

export class Stage {
  constructor(canvas,options={}){
    const renderer=new WebGLRenderer({
      canvas,alpha:false,antialias:false,depth:true,stencil:false,powerPreference:'high-performance',
      premultipliedAlpha:false,preserveDrawingBuffer:false
    });
    renderer.autoClear=false;
    renderer.info.autoReset=false;
    renderer.setClearColor(0,1);
    this.hdr=renderer.extensions.has('EXT_color_buffer_float')||renderer.extensions.has('EXT_color_buffer_half_float');
    this.renderer=renderer;
    const gl=renderer.getContext();
    this.volumeEdge=Math.min(options.volumeEdge??Infinity,gl.getParameter(gl.MAX_3D_TEXTURE_SIZE));
    this.scene=new Scene();
    this.camera=new PerspectiveCamera(30,ASPECT,.04,400);
    this.img=createTarget(2,2,this.hdr,true);
    this.materials=[];
    this.eye=V();
    this.size=V2();
    this.quality=options.quality??1;
    this.u=uniforms({
      uScreen:this.size, uBasis:new Matrix3(),uVP:new Matrix4(),uEye:this.eye,
      uLens:V4(),uFocus:V4(),uTime:0,uClock:0,uQuality:this.quality,
      uEnvironment:V4(1,1,1,1),uSun:V(0,.8,-.6),uKey:V(1,1,1),uAmbient:V(),
      uDepthColor:V(),uHorizon:V(),uVeil:V(),uExtinction:V(),
      uEmber:V4(0,0,0,.1),uPower:0,uDawn:0,uPulse:0,uRand:randomTexture(),uBlue:ditherTexture(),uCloudNoise:emptyVolume(),
      uCaustic:null,uShadow:null,uLightVP:new Matrix4(),uCast:0,uQuillShadow:V2(),tWaterShadow:null,uWaterHaze:0,
      uSunSize:.15,uSurface:23,uFocalPoint:V(),uBend:V2(),uMirroring:0,uRift:V4(0,0,0,0)
    });
    if(__STUDIO__){
      renderer.debug.onShaderError=(gl,program,vs,fs)=>{
        const msg=[gl.getProgramInfoLog(program),gl.getShaderInfoLog(vs),gl.getShaderInfoLog(fs)].filter(Boolean).join('\n');
        for(const shader of [vs,fs]){
          const src=gl.getShaderSource(shader)?.split('\n')||[];
          const lines=[...gl.getShaderInfoLog(shader).matchAll(/ERROR:\s*\d+:(\d+):/g)];
          for(const [,line] of lines.slice(0,4))console.error(src.slice(line-3,+line+2).join('\n'));
        }
        console.error(msg);
        throw Error(msg);
      };
    }
  }
  resize(width,quality=this.quality,aspect=ASPECT){
    const w=Math.max(80,Math.round(width/2)*2),h=Math.round(w/aspect);
    this.size.set(w,h);
    this.camera.aspect=aspect;
    this.renderer.setSize(w,h,false);
    this.img.setSize(w,h);
    this.quality=quality;
    this.u.uQuality.value=quality;
  }
  set(f){
    const u=this.u, camera=this.camera;
    u.uTime.value=f.time;
    u.uClock.value=f.clock;
    this.eye.copy(f.eye);
    placeCamera(camera,f);
    const rad=Math.tan(f.fov*DEG*.5);
    u.uBend.value.set(f.shiftX*rad*camera.aspect,f.shiftY*rad);
    u.uLens.value.set(rad,camera.aspect,camera.near,camera.far);
    u.uBasis.value.setFromMatrix4(camera.matrixWorld);
    u.uVP.value.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    u.uFocus.value.set(f.focus??f.eye.distanceTo(f.at),f.aperture,f.circle,f.soft);
    u.uFocalPoint.value.copy(f.at);
    u.uSun.value.copy(f.sun).normalize();
    u.uKey.value.copy(f.key);
    u.uAmbient.value.copy(f.ambient);
    u.uDepthColor.value.copy(f.deep);
    u.uHorizon.value.copy(f.horizon);
    u.uVeil.value.copy(f.veil);
    u.uExtinction.value.copy(f.haze);
    u.uEnvironment.value.set(f.under,f.beams,f.flow,f.region);
    u.uEmber.value.copy(f.ember);
    u.uPower.value=f.power;
    u.uDawn.value=f.dawn;
    u.uPulse.value=f.pulse;
    u.uSurface.value=f.surface;
    if(f.rift)u.uRift.value.copy(f.rift);
    else u.uRift.value.z=0;
    u.uSunSize.value=f.sunSize;
    u.uCast.value=0;
    u.uQuillShadow.value.set(0,0);
  }
  draw(){
    const r=this.renderer;
    r.setRenderTarget(this.img);
    r.clear(true,true,false);
    r.render(this.scene,this.camera);
  }
  dispose(){
    this.img.dispose();
    this.renderer.dispose();
  }
}
