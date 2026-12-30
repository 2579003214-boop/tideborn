import {Mesh,Camera,Scene,DoubleSide,AdditiveBlending,RedFormat,HalfFloatType,RepeatWrapping,
  LinearMipmapLinearFilter,LinearFilter,OneFactor, CustomBlending, AddEquation} from 'three';
import {material, createTarget} from '../core/gpu.js';
import {grid} from '../core/geometry.js';

const vert=`
out vec2 vSource;
out vec2 vDest;
void wave(inout vec2 gradient,vec2 k,float strength,float phase) {
  float a=dot(k,vSource)*TAU+phase;
  gradient+=normalize(k)*(sin(a)+.22*sin(2.*a-.4))*strength;
}
void main(){
  // Integer wave numbers keep the focused light field continuous at tile borders.
  vSource=uv*1.32-.16;
  float t=uClock*.59;
  vec2 d=vec2(0.);
  wave(d,vec2(1,3),.0208,t*.76+1.54);
  wave(d,vec2(-3,-1),.017,-t*.61+3.8);
  wave(d,vec2(4,-3),.019,t*.94+.22);
  wave(d,vec2(-2,5),.013,-t*1.03+2.1);
  wave(d,vec2(3,7),.010,t*1.41+.04);
  wave(d,vec2(-7,4),.011,-t*1.32+3.6);
  wave(d,vec2(10,1),.0051,t*1.64+2.2);
  wave(d,vec2(-9,-8),.0037,t*1.74+5.2);
  wave(d,vec2(7,-12),.0031,-t*1.91+1.53);
  wave(d,vec2(16,7),.0028,t*2.04+.18);
  wave(d,vec2(15,-11),.002,-t*2.24+.58);
  wave(d,vec2(17,14),.001,t*2.57+3.43);
  vDest=vSource+d*.735;
  gl_Position=vec4(2.*vDest-1.,0.,1.);
}
`;
const frag=`
in vec2 vSource;
in vec2 vDest;
void main(){
  vec2 ax=dFdx(vSource),ay=dFdy(vSource);
  vec2 bx=dFdx(vDest),by=dFdy(vDest);
  float compression=abs(ax.x*ay.y-ax.y*ay.x)/max(1.e-9,abs(bx.x*by.y-bx.y*by.x));
  color=vec4(min(4.,compression*.244),0.,0.,1.);
}
`;

export class FocusNet {
  constructor(stage){
    const r=stage.hdr?512:384;
    this.stage=stage;
    this.screen=createTarget(r,r,stage.hdr,false,false,{
      wrapS:RepeatWrapping,wrapT:RepeatWrapping,format:RedFormat,
      generateMipmaps:true,minFilter:LinearMipmapLinearFilter,magFilter:LinearFilter,
    });
    this.camera=new Camera();
    this.scene=new Scene();
    const mat=material('wave caustics',vert,frag,stage.u,{
      side:DoubleSide,transparent:true,depthTest:false,depthWrite:false,
      blending:CustomBlending,blendEquation:AddEquation,blendSrc:OneFactor,blendDst:OneFactor,
      forceSinglePass:true
    });
    const mesh=new Mesh(grid(140,140),mat);
    mesh.frustumCulled=false;
    this.scene.add(mesh);
    stage.u.uCaustic.value=this.screen.texture;
  }
  update(f) {
    if(f.under<.01 && !f.caustics)return;
    const r=this.stage.renderer;
    r.setRenderTarget(this.screen);
    r.clear(true,false,false);
    r.render(this.scene,this.camera);
  }
}
