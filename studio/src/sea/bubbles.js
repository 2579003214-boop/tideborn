import {Mesh,DoubleSide,DynamicDrawUsage,CustomBlending,OneFactor,OneMinusSrcAlphaFactor} from 'three';
import {material,uniforms} from '../core/gpu.js';
import {grid,instances,attribute} from '../core/geometry.js';
import {V,V4,Y,Z,TAU,mix,clamp,sin,cos,cubic,gauss} from '../core/motion.js';
import {Plume} from './entrainment.js';
import air from './air.glsl';
import cellsVS from './bubble.vert.glsl';
import cellsFS from './bubble.frag.glsl';

const filamentVS=`
in vec4 aLine;
out vec4 vLine;
out vec3 vWorld;
void main(){
  vLine=aLine;
  vWorld=position;
  gl_Position=uVP*vec4(position,1.);
}
`;
const filamentFS=`
in vec4 vLine;
in vec3 vWorld;
void main(){
  vec3 D=normalize(vWorld-uEye);
  vec3 q=normalize(vWorld-vLine.xyz);
  vec3 N=normalize(cross(dFdx(vWorld),dFdy(vWorld)));
  if(dot(N,q)<0.)N=-N;
  N=normalize(mix(N,q,.541));
  if(dot(D,N)>0.||vLine.w<.000016)discard;
  vec3 T=refract(D,N,1.332);
  float leg=2.*vLine.w*max(0.,-dot(T,N));
  vec3 N2=normalize(q+T*(leg/vLine.w));
  float px=.5*vLine.w*uScreen.y/(uLens.x*viewZ(vWorld));
  vec3 col=cavity(vWorld,D,N,N2,T,leg,px,.598,vLine.xyz,q);
  float op=mask(.0,1.,px)*mask(.000016,.00036,vLine.w);
  color=vec4(col*op,op);
}
`;

const nv=392,nh=29;
const optics={
  depthWrite:true,transparent:true,side:DoubleSide,forceSinglePass:true,blending:CustomBlending,
  blendSrc:OneFactor,blendDst:OneMinusSrcAlphaFactor
};
export class Bubbles {
  constructor(stage,glass){
    this.plume=new Plume();
    const limit=this.capacity=31000;
    const u=this.u={...stage.u,...uniforms({uBubbleLight:V4(1,1,1,1)}),uThrough:glass.image};
    const g=instances(grid(1,1),limit,{aCell:new Float32Array(limit*4),aPhase:new Float32Array(limit*4)});
    this.cell=g.attributes.aCell;
    this.phase=g.attributes.aPhase;
    this.cell.setUsage(DynamicDrawUsage);this.phase.setUsage(DynamicDrawUsage);
    const cells=this.cells=new Mesh(g,material('Entrainment',cellsVS,air+cellsFS,u,optics));
    cells.renderOrder=50;
    cells.onBeforeRender=glass.capture;
    const tube=grid(nv,nh);
    attribute(tube,'aLine',new Float32Array((nv+1)*(nh+1)*4),4);
    tube.attributes.position.setUsage(DynamicDrawUsage);
    tube.attributes.aLine.setUsage(DynamicDrawUsage);
    const strand=this.strand=new Mesh(tube,material('Air toroid',filamentVS,air+filamentFS,u,optics));
    strand.renderOrder=51;
    strand.frustumCulled=cells.frustumCulled=false;
    stage.scene.add(cells,strand);
    this.n=0;
  }
  place(x,y,z,r,seed,age,alpha=1){
    if(r<=.000005||alpha<=.001||this.n>=this.capacity)return;
    const j=this.n++;
    this.cell.setXYZW(j,x,y,z,r);
    this.phase.setXYZW(j,seed,age,alpha,0);
  }
  curl(t,scale=1){
    const {position:pos,aLine:line}=this.strand.geometry.attributes;
    const center=V(),axis=V(),a=V(),b=V(),prev=V(),q=V();
    const plume=this.plume;
    for(let i=0;i<=nv;i++){
      let u=(i%nv)/nv, angle=u*TAU;
      plume.strand(t,u,center);
      plume.strand(t,u-.5/nv,prev);
      plume.strand(t,u+.5/nv,axis).sub(prev).normalize();
      a.crossVectors(axis,Y).normalize();
      b.crossVectors(a,axis);
      const s=angle+.56*t;
      const alpha=cubic(.661,.179,t+.089*sin(s*12.)+.135*cos(5.*s+2.56)+.042*sin(19.*s+4.41));
      let rad=scale*.0062*(.97+.113*sin(s*6.)+.14*sin(s*11.+.442)+.073*cos(21.*s)+.054*sin(29.*s+.601));
      rad*=alpha;
      for(let j=0;j<=nh;j++){
        const k=i+(nv+1)*j;
        const v=TAU*j/nh+angle*2;
        const shear=1+.131*sin(2*v+s*4.-t*22)+.083*cos(3*v-3.*s+t*38)+.044*cos(5*v-12*s+t*7);
        q.copy(center).addScaledVector(a,rad*shear*cos(v)).addScaledVector(b,rad*shear*sin(v));
        pos.setXYZ(k,q.x,q.y,q.z);
        line.setXYZW(k,center.x,center.y,center.z,rad);
      }
    }
    pos.needsUpdate=line.needsUpdate=true;
  }
  update(f,wake){
    this.n=0;
    const h=f.bubbles??(f.wake?.glass?{}:null);
    const {cells,strand}=this;
    cells.visible=strand.visible=false;
    if(!h)return;
    this.u.uBubbleLight.value.set(h.light??1,1,1,1);
    if(h.time!=null){
      const t=h.time;
      this.plume.draw(this,t,h.volume??1);
      if(t<.69 && h.filament!==false){
        this.curl(t,h.tube??1);
        strand.visible=true;
      }
    }
    if(wake&&f.wake?.glass)wake.vortices.air(this,f.wake.glass);
    if(h.extras)h.extras(this,f);
    cells.visible=this.n>0;
    cells.geometry.instanceCount=this.n;
    for(const attr of [this.cell,this.phase]){
      attr.clearUpdateRanges();
      if(this.n){attr.addUpdateRange(0,this.n*4);attr.needsUpdate=true;}
    }
  }
}
