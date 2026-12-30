import {Scene,Mesh,Points,BufferGeometry,Float32BufferAttribute,InstancedBufferAttribute,
  DynamicDrawUsage,CustomBlending,OneMinusSrcAlphaFactor,OneFactor,AddEquation,AlwaysDepth} from 'three';
import {V,V2,V4,clamp,cubic,prng} from '../core/motion.js';
import {Pass,material,createTarget,uniforms} from '../core/gpu.js';
import {grid,instances} from '../core/geometry.js';
import {inMirrorOnly} from '../core/reflections.js';
import {Parcels} from './parcelData.js';
import parcel from './parcel.glsl';
import shadowVert from './waterShadow.vert.glsl';
import shadowFrag from './waterShadow.frag.glsl';
import shellVert from './sprayShell.vert.glsl';
import shellFrag from './sprayShell.frag.glsl';
import mirrorFrag from './sprayMirror.frag.glsl';
import washFS from './wash.glsl';
import resolveFS from './rivulet.glsl';
import atomizeVert from './atomize.vert.glsl';
import atomizeFrag from './atomize.frag.glsl';
import crestVert from './crest.vert.glsl';
import flood from './flood.glsl';
import {domeDomain} from '../sky/atmosphere.js';

const additive={transparent:true,depthWrite:false,depthTest:false,
  blending:CustomBlending,blendEquation:AddEquation,blendSrc:OneFactor,blendDst:OneFactor};

// Screen-space reconstruction of anisotropic Lagrangian sheets. The lens
// reads from a separate colour attachment after the transparent resolve.
export class Spindrift {
  constructor(stage,sky,ocean){
    this.stage=stage;
    const db=this.db=new Parcels();
    this.opacity=createTarget(704,704,stage.hdr);
    stage.u.tWaterShadow.value=this.opacity.texture;
    const u=this.u={...stage.u,...uniforms({
      uKnots:V4(),uLightWidth:30,uPlume:V4(),uSpray:V4(),uInspect:0,
      uPursuit:V(),uAtomize:V2(),
      tParcels:db.texture,tOriginalDepth:stage.img.depthTexture,tBody:stage.img.texture
    })};
    const attr=this.attr=new InstancedBufferAttribute(db.visible,4);
    attr.setUsage(DynamicDrawUsage);
    const g=this.g=instances(grid(1,1,(p,s,t)=>p.set(2*s-1,2*t-1,0)),0);
    g.setAttribute('aStrip',attr);
    const layer=(name,vs,fs,settings,geometry=g)=>{
      const group=new Scene();
      const mesh=new Mesh(geometry,material(name,parcel+vs,fs,u,settings));
      mesh.frustumCulled=false;
      group.add(mesh);
      return group;
    };
    this.shade=layer('Water columns',shadowVert,shadowFrag,additive);
    this.daughters=new Scene();
    const daughter=(mist)=>{
      const src=new BufferGeometry();
      const n=mist?2:16;
      const positions=new Float32Array(n*3);
      for(let i=0;i<n;i++)positions[i*3]=i;
      src.setAttribute('position',new Float32BufferAttribute(positions,3));
      const dots=instances(src,0);
      dots.setAttribute('aStrip',attr);
      const shader=material(mist?'Suspended mist':'White horses',parcel+atomizeVert,atomizeFrag,u,{
        ...additive,blendDst:OneMinusSrcAlphaFactor,depthTest:true,defines:mist?{VAPOUR:1}:{}
      });
      const system=new Points(dots,shader);
      system.frustumCulled=false;
      system.renderOrder=mist?0:1;
      this.daughters.add(system);
      return system;
    };
    this.cloud=daughter(true);
    this.glass=daughter(false);
    const field=ocean.flood;
    const seq=prng(890413);
    const spray=new BufferGeometry();
    spray.setAttribute('position',new Float32BufferAttribute(Float32Array.from({length:114688*3},()=>seq()),3));
    const crestUniforms={...u,...uniforms({uSampleRate:V4(field.start,1/field.step,1/field.k,1)}),
      uFlood:ocean.u.uFlood,uBasin:ocean.u.uBasin,tFlood:ocean.u.tFlood};
    const lips=material('Bow wave',flood+crestVert,atomizeFrag,crestUniforms,{
      ...additive,blendDst:OneMinusSrcAlphaFactor,depthTest:true
    });
    this.bow=new Points(spray,lips);
    this.bow.frustumCulled=false;
    this.bow.renderOrder=2;
    this.daughters.add(this.bow);
    this.shell=layer('Detached sheets',shellVert,shellFrag,{});
    this.echo=layer('Reflected water',shellVert,mirrorFrag,{});
    inMirrorOnly(this.echo);
    stage.scene.add(this.echo);
    this.volume=layer('Chord integral',shellVert,shellFrag,{...additive,defines:{ACCUMULATE_MASS:1}});
    const target=(depth=false)=>createTarget(2,2,stage.hdr,depth,true);
    this.surface=target(true);
    this.mass=target();
    this.line=target();
    this.sheet=target();
    this.merge=createTarget(2,2,stage.hdr,true);
    const blur=(x,y,source)=>new Pass('Curvature relax',washFS,{...u,...uniforms({
      uAlong:V2(x,y),tCap:source.texture
    })});
    this.across=blur(1,0,this.surface);
    this.down=blur(0,1,this.line);
    this.resolve=new Pass('Spray refraction',domeDomain+resolveFS,{...u,...uniforms({
      tCap:this.surface.texture,tSheet:this.sheet.texture,tMass:this.mass.texture,
      tCelestial:sky.celestial.texture
    }),uBearing:sky.u.uBearing},{depthTest:true,depthFunc:AlwaysDepth,depthWrite:true});
    this.active=false;
  }
  resize(){
    const {size,quality}=this.stage;
    for(const rt of [this.surface,this.mass,this.line,this.sheet,this.merge])rt.setSize(size.x,size.y);
    const w=quality<.67?448:quality<.96?576:800;
    this.opacity.setSize(w,w);
    const copies=quality<.57?4:quality<.76?6:quality<.94?9:quality<1.12?12:16;
    this.glass.geometry.setDrawRange(0,copies);
    this.cloud.geometry.setDrawRange(0,quality<.75?1:2);
    const events=quality<.57?39168:quality<.82?65536:quality<1.03?93184:114688;
    this.bow.geometry.setDrawRange(0,events);
    this.u.uAtomize.value.set(Math.pow(12/copies,.74),Math.pow(103424/events,.739));
  }
  cast(f){
    const {stage,u,db,attr,g}=this;
    const r=stage.renderer;
    const j=f.breach;
    this.active=this.echo.visible=false;
    stage.u.uWaterHaze.value=0;
    if(!j||j.time<db.start||j.time>db.end+.01)return;
    if(j.shell<.001&&j.drops<.001&&j.mist<.001&&j.bow<.001)return;
    const t=j.time;
    const life=cubic(db.start,db.start+.094,t)*cubic(db.end,db.end-.49,t);
    if(!life)return;
    if(db.select(t)){
      attr.clearUpdateRanges();
      attr.addUpdateRange(0,db.count*4);
      attr.needsUpdate=true;
      this.cloud.geometry.instanceCount=this.glass.geometry.instanceCount=g.instanceCount=db.count;
    }
    if(!db.count)return;
    this.active=true;
    u.uKnots.value.set((t-db.start)/db.step,1./db.step,db.dx,1./db.grid);
    u.uPlume.value.set(life*(j.shell??1),j.size??1,j.spray??1,j.light??1);
    u.uSpray.value.set(life*(j.mist??1),life*(j.drops??1),j.layers??1,j.blend??1);
    u.uInspect.value=j.inspect??0;
    this.bow.material.uniforms.uSampleRate.value.w=life*(j.bow??1);
    this.echo.visible=u.uPlume.value.x>.012;
    u.uPursuit.value.set(0,0,0);
    if(j.pursuit)u.uPursuit.value.copy(j.pursuit);
    u.uLightWidth.value=f.shadowWidth;
    if(stage.hdr&&f.shadow){
      r.setRenderTarget(this.opacity);
      r.clear(true,false,false);
      r.render(this.shade,stage.camera);
      stage.u.uWaterHaze.value=2.194*life*(j.shell??1);
    }
  }
  integrate(){
    const {stage,u}=this;
    if(!this.active)return stage.img;
    const r=stage.renderer;
    let target=stage.img;
    if(stage.hdr&&u.uPlume.value.x>=.01)target=this.refract();
    if(!u.uInspect.value){
      this.glass.visible=u.uSpray.value.y>.001;
      this.cloud.visible=u.uSpray.value.x>.001;
      this.bow.visible=this.bow.material.uniforms.uSampleRate.value.w>.001;
      r.setRenderTarget(target);
      r.render(this.daughters,stage.camera);
    }
    return target;
  }
  refract(){
    const {stage}=this;
    const r=stage.renderer;
    r.setClearAlpha(0);
    r.setRenderTarget(this.surface);
    r.clear(true,true,false);
    r.render(this.shell,stage.camera);
    r.setRenderTarget(this.mass);
    r.clear(true,false,false);
    r.render(this.volume,stage.camera);
    r.setClearAlpha(1);
    this.across.run(r,this.line);
    this.down.run(r,this.sheet);
    this.resolve.run(r,this.merge);
    return this.merge;
  }
}
