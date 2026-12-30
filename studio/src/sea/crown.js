import {Mesh,DataTexture,RGBAFormat,FloatType,NearestFilter,
        DoubleSide,CustomBlending,SrcAlphaFactor,OneMinusSrcAlphaFactor,OneFactor} from 'three';
import {V,V2,V4,PI,TAU,clamp,mix,cubic,bump,gauss} from '../core/motion.js';
import {grid} from '../core/geometry.js';
import {material,uniforms} from '../core/gpu.js';
import {scalarVolume} from '../core/textures.js';
import scalar from '../core/scalarVolume.glsl';
import {orbOptics} from './dew.js';
import arrival from './arrival.glsl';
import {inMirrorOnly} from '../core/reflections.js';
import {Meridian} from './meridian.js';
import calm from '../assets/hush.bin';
import {lip,frieze} from './instability.js';
import folds from './sheet.glsl';
import vertex from './crown.vert.glsl';
import fragment from './crown.frag.glsl';

const BANDS=768;
const FACETS=224;
function strip(n){
  const tex=new DataTexture(new Float32Array(4*n),n,1,RGBAFormat,FloatType);
  tex.minFilter=tex.magFilter=NearestFilter;
  tex.needsUpdate=true;
  return tex;
}
export class Chalice{
  field(source){
    return scalarVolume(source.volume,source.u,source.v,source.m,this.paired);
  }
  constructor(stage,beads){
    this.stage=stage;
    const source=this.source=new Meridian();
    this.last=new Meridian(calm);
    this.paired=Math.max(source.u,this.last.u)>stage.volumeEdge;
    const {n,rad:radius,bottom,top,range}=source;
    const field=this.deep=this.field(source);
    this.shallow=this.field(this.last);
    if(this.last.n!==n)throw Error('两次落水的剖面精度不同');
    const u=this.u={...beads.u,...uniforms({
      uChalice:V4(),tAxis:strip(n),tCorrugation:strip(BANDS),tDistance:field,
      tSounding:null,tSoundingBlur:null,
      uSection:V4(radius,bottom,top,range),uImpact:V4(),uLamella:V4(),
      uRefraction:V4(),uHush:V4(),uLanding:0,uPoleHeight:0,uInspection:0,uMaxPath:50,uBounces:3,uTetra:4
    })};
    this.coarse=grid(216,(n-1)/2);
    this.fine=grid(504,n-1);
    this.mesh=new Mesh(this.fine,material('The first breath',folds+vertex,
      orbOptics+scalar+'\n'+folds+'\n'+arrival+'\n'+fragment,u,{side:DoubleSide,blending:CustomBlending,
        defines:this.paired?{PAIRED_X:1}:{},
        blendSrc:SrcAlphaFactor,blendDst:OneMinusSrcAlphaFactor,blendSrcAlpha:OneFactor,
        blendDstAlpha:OneMinusSrcAlphaFactor}));
    this.mesh.frustumCulled=false;
    this.mesh.visible=false;
    this.mesh.renderOrder=-106;
    // The reflected pupil sees only the cap above the plane. A separate
    // index range leaves the wave train out of this smaller view.
    const reflection=this.reflection=new Mesh(grid(FACETS,(n-1)/2),this.mesh.material);
    reflection.visible=false;
    reflection.frustumCulled=false;
    reflection.renderOrder=-106;
    inMirrorOnly(reflection);
    // The volume solver already traces the paths behind the first hit.
    // Keep the foremost surface in the depth buffer before tracing sheets
    // which cross one another in projection. Same vertices and projection.
    const entrance=this.entrance=new Mesh(this.fine,material('First liquid crossing',folds+vertex,
      'void main(){color=vec4(0.);}',u,{side:DoubleSide,colorWrite:false,depthWrite:true}));
    entrance.visible=false;entrance.frustumCulled=false;entrance.renderOrder=-107;
    stage.scene.add(entrance,this.mesh,reflection);
    this.shape=V4();
    this.temp=[];
  }
  update(f){
    const c=f.crown;
    this.mesh.visible=!!c;
    this.entrance.visible=false;
    this.reflection.visible=false;
    if(!c)return;
    const {time:t,origin:O,scale:r}=c;
    this.mesh.geometry=this.stage.quality<.64?this.coarse:this.fine;
    this.entrance.geometry=this.mesh.geometry;
    this.entrance.visible=c.seal??(!c.hush&&t>.521&&t<2.304);
    const u=this.u;
    u.uLanding.value=c.landing??0;
    const texture=u.tAxis.value;
    const source=c.hush?this.last:this.source;
    u.tDistance.value=c.hush?this.shallow:this.deep;
    u.uSection.value.set(source.rad,source.bottom,source.top,source.range);
    u.uHush.value.set(c.hush?1:0,c.opacity??1,c.halo??0,c.entry??0);
    const z=source.trace(t,texture.image.data);
    u.uPoleHeight.value=texture.image.data[1];
    if(u.uLanding.value>0){
      const line=texture.image.data;
      // Stop at the first trough. The low outer ripples are water
      // reflecting the cap and never part of its virtual silhouette.
      let j=0;
      while(j<source.n-1&&line[j*4+1]>.0015)j++;
      this.reflection.visible=j>0;
      const rows=Math.min((source.n-1)/2,Math.ceil((j+2)/2));
      this.reflection.geometry.setDrawRange(0,6*FACETS*rows);
    }
    texture.needsUpdate=true;
    const teeth=u.tCorrugation.value;
    if(c.hush)teeth.image.data.fill(0);
    else for(let k=0;k<BANDS;k++){
      frieze(TAU*k/BANDS,t,this.temp,c.warp??1);
      teeth.image.data.set(this.temp,k*4);
    }
    teeth.needsUpdate=true;
    const [radius,height]=lip(t);
    u.uChalice.value.set(O.x,O.y,O.z,r);
    u.uLamella.value.set(Math.max(.54,radius),Math.max(.256,height),c.hush?0:bump(.145,.455,2.327,2.766,t),c.ripple??1);
    u.uImpact.value.set(t,z,c.spin??0,c.reflection??1);
    u.uRefraction.value.copy(c.refraction??V4(1,1,1,1));
    u.uInspection.value=c.view??0;
    u.uMaxPath.value=this.stage.quality<.475?28:50;
    u.uBounces.value=this.stage.quality<.447?1:this.stage.quality<.671?2:3;
  }
}
