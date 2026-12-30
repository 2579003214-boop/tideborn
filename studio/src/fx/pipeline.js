import {LinearMipmapLinearFilter,LinearFilter} from 'three';
import {V,V2,V4,clamp} from '../core/motion.js';
import {Pass,uniforms,createTarget} from '../core/gpu.js';
import shafts from '../sea/shafts.glsl';
import haar from '../sky/haar.glsl';
import denoise from '../sea/denoise.glsl';
import lens from './lens.glsl';
import exposure from './exposure.glsl';
import bokeh from './bokeh.glsl';
import bloom from './bloom.glsl';
import combine from './combine.glsl';
import grade from './grade.glsl';
import optical from './optical.glsl';
import sunGate from './sunGate.glsl';

export class Pipeline {
  constructor(stage,shutter){
    this.shutter=shutter;
    const {u,img,hdr}=stage;
    const target=()=>createTarget(2,2,hdr);
    this.stage=stage;
    this.beamRT=target();
    this.beamFilter=target();
    this.full=createTarget(2,2,hdr,false,false,{generateMipmaps:true,
      minFilter:LinearMipmapLinearFilter,magFilter:LinearFilter});
    this.defocus=target();
    this.sunMask=createTarget(1,1,false,false,true);
    this.sunMeter=new Pass('Iris occlusion',sunGate,{...u,...uniforms({
      uSunPin:V(),tRaw:img.texture,tDepth:img.depthTexture
    })});
    this.low=Array.from({length:6},target);
    this.high=Array.from({length:5},target);
    this.beams=new Pass('shafts',shafts,{...u,...uniforms({
      tDepth:img.depthTexture,uPassSize:V2(),uRange:90
    })});
    this.haar=new Pass('Sea mist',haar,{...u,...uniforms({
      tDepth:img.depthTexture,uSeaMist:V4(),uRange:421
    })});
    this.denoise=new Pass('scattering filter',denoise,{...u,...uniforms({
      tScatter:this.beamRT.texture,uStep:V2()
    })});
    this.lens=new Pass('advection of light',lens,{...u,...uniforms({
      tDepth:img.depthTexture,tScene:img.texture,tScatter:this.beamFilter.texture,
      uHasBeams:0,uSmall:V2(),uRange:90,uOptics:0
    })});
    const controls={...this.lens.u,...shutter.kits};
    if(__STUDIO__)controls.uViewTravel={value:0};
    this.moving=new Pass('Exposure',
      '#define FINITE_SHUTTER\n'+(__STUDIO__?'#define EXPOSE_MAP\n':'')+exposure+'\n'+lens,controls);
    this.bokeh=new Pass('aperture',bokeh,{...u,...uniforms({
      tImage:this.full.texture,uPassSize:V2(),uTaps:25
    })});
    this.down=new Pass('halation',bloom,{...u,...uniforms({
      tSource:null,tBlur:this.defocus.texture,uTexel:V2(),uFirst:0,uThreshold:0,uUseBlur:0
    })});
    this.up=new Pass('diffusion',combine,{...u,...uniforms({
      tSmall:null,tLarge:null,uStep:V2(),uWeight:.721
    })});
    this.grade=new Pass('positive print',optical+grade,{...u,...uniforms({
      tDepth:img.depthTexture,uOptical:V4(),tSunGate:this.sunMask.texture,
      tImage:this.full.texture,tBlur:this.defocus.texture,tBloom:this.high[0].texture,
      tHaze:this.low[2].texture,uColor:V4(),uLensFX:V4(),uGlow:V4(),uGate:V4(),
      uTint:V(1,1,1),uLift:V(),uBlur:0
    }),uSunPin:this.sunMeter.u.uSunPin});
  }
  resize(){
    const {size,quality}=this.stage;
    let w=size.x,h=size.y;
    const w1=Math.ceil(w*.5),h1=Math.ceil(h*.5);
    const amount=quality>.87?.51:.36;
    this.beamRT.setSize(Math.ceil(w*amount),Math.ceil(h*amount));
    this.beamFilter.setSize(this.beamRT.width,this.beamRT.height);
    this.denoise.u.uStep.value.set(1/this.beamRT.width,1/this.beamRT.height);
    this.beams.u.uPassSize.value.set(this.beamRT.width,this.beamRT.height);
    this.lens.u.uSmall.value.set(this.beamRT.width,this.beamRT.height);
    this.full.setSize(w,h);
    this.defocus.setSize(w1,h1);
    this.bokeh.u.uPassSize.value.set(w1,h1);
    for(let i=0;i<this.low.length;i++){
      w=Math.max(2,Math.ceil(w*.5));h=Math.max(2,Math.ceil(h*.5));
      this.low[i].setSize(w,h);
      if(i<this.high.length)this.high[i].setSize(w,h);
    }
  }
  run(f,input=this.stage.img,incident=false){
    const {stage,beams,lens,bokeh,down,up,grade,low,high,full,defocus}=this;
    const {renderer:r,quality:q}=stage;
    for(const pass of [beams,this.haar,lens,grade])pass.u.tDepth.value=input.depthTexture;
    lens.u.tScene.value=input.texture;
    const shafts=f.under>.005 && f.beams>.001;
    const mist=!!f.haar && f.haar.x>0 && !shafts;
    const blur=f.aperture>0. && f.circle*stage.size.y>1.;
    if(shafts){
      beams.u.uRange.value=f.range??90.;
      lens.u.uRange.value=beams.u.uRange.value;
      beams.run(r,this.beamRT);
      this.denoise.run(r,this.beamFilter);
    }
    if(mist){
      this.haar.u.uSeaMist.value.copy(f.haar);
      lens.u.uRange.value=this.haar.u.uRange.value;
      this.haar.run(r,this.beamRT);
      this.denoise.run(r,this.beamFilter);
    }
    lens.u.uHasBeams.value=+(shafts||mist);
    if(this.shutter.active){
      if(__STUDIO__)this.moving.u.uViewTravel.value=f.showTravel??0;
      this.shutter.capture(input);
      this.moving.run(r,full);
    }else lens.run(r,full);
    if(blur){
      bokeh.u.uTaps.value=q<.54?15:q<1.03?31:49;
      bokeh.run(r,defocus);
    }
    if(incident)return;
    const d=down.u;
    d.uThreshold.value=f.threshold;
    for(let i=0;i<low.length;i++){
      const src=i===0?full:low[i-1];
      d.tSource.value=src.texture;
      d.uTexel.value.set(1./src.width,1./src.height);
      d.uFirst.value=+(i===0);
      d.uUseBlur.value=+(blur&&i===0);
      down.run(r,low[i]);
    }
    const uu=up.u;
    for(let i=high.length-1;i>=0;i--){
      const small=i===high.length-1?low[i+1]:high[i+1];
      uu.tSmall.value=small.texture;
      uu.tLarge.value=low[i].texture;
      uu.uWeight.value=f.scatter??.78;
      uu.uStep.value.set(1./small.width,1./small.height);
      up.run(r,high[i]);
    }
    const col=grade.u;
    if(f.optical)col.uOptical.value.copy(f.optical);
    else col.uOptical.value.set(0,0,0,0);
    if(col.uOptical.value.y>.0001){
      const u=this.sunMeter.u;
      u.uSunPin.value.copy(f.sunPin??f.sun).normalize();
      u.tDepth.value=input.depthTexture;
      u.tRaw.value=input.texture;
      this.sunMeter.run(r,this.sunMask);
    }
    col.uColor.value.set(f.exposure,f.brightness,f.saturation,f.contrast);
    col.uGate.value.set(f.fade,f.flash,0,0);
    col.uGlow.value.set(f.bloom,f.diffuse,f.streak,0);
    col.uLensFX.value.set(f.fringe,f.distort,f.grain,f.vignette);
    col.uTint.value.copy(f.tint);
    col.uLift.value.copy(f.lift);
    col.uBlur.value=+blur;
    grade.run(r);
  }
}
