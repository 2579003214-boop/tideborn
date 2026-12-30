import {Film} from '../core/film.js';
import {ASPECT,collectPrograms} from '../core/gpu.js';
import {DURATION} from '../core/frame.js';
import {clamp} from '../core/motion.js';
import {timeline} from '../shots/timeline.js';
import {frontispiece} from '../shots/cover.js';
import {Soundstage,decodeMaster} from './soundstage.js';
import {Quality,layout} from './quality.js';
import {Remote,select} from './remote.js';
import sound from '../assets/audio.bin';

const task=(ms=0)=>new Promise(done=>setTimeout(done,ms));
const cues=[2.63,9.25,15.724,18.319,19.42,24.117,30.73,34.427,40.713,47.71,52.09,56.73,64.12,
  70.322,76.109,81.322,86.27,94.431,97.17,101.73,104.461,106.427,108.24,110.891];
const GPU='请用启用了硬件加速的桌面版 Chrome 或 Edge 打开此文件，并确认设备支持 WebGL 2 和浮点颜色缓冲。';

class Cinema{
  constructor(){
    this.canvas=select('screen');
    this.gate=select('aperture');
    this.compact=matchMedia('(pointer:coarse)').matches&&Math.min(innerWidth,innerHeight)<872;
    this.reduced=matchMedia('(prefers-reduced-motion: reduce)');
    this.ui=new Remote(this);
    this.quality=new Quality({compact:this.compact});
    this.sound=null;
    this.film=null;
    this.tick=0;
    this.coverSeconds=0;
    this.previous=-1;
    this.frameCost=0;
    this.pending=false;
    this.pendingSound=0;
    this.serial=0;
    this.frost=false;
    this.resizeTimer=0;
    this.tickNow=t=>{
      this.tick=0;
      try{this.advance(t);}catch(e){this.failure(e);}
    };
    this.events();
  }
  get mode(){return this.ui.mode;}
  get cover(){return this.mode==='cover'||this.mode==='end';}
  request(){
    if(this.frost||document.hidden||this.tick)return;
    this.tick=requestAnimationFrame(this.tickNow);
  }
  cancel(){
    if(this.tick)cancelAnimationFrame(this.tick);
    this.tick=0;
  }
  events(){
    this.canvas.addEventListener('webglcontextlost',e=>{
      e.preventDefault();
      this.frost=true;
      this.cancel();
      ++this.serial;
      ++this.pendingSound;
      if(this.mode!=='lost'){
        this.resumeMode=['film','opening'].includes(this.mode)?'film':
          ['end','closing'].includes(this.mode)?'end':'cover';
      }
      this.sound?.hold();
      this.pending=false;
      this.ui.setActive(false,false);
      this.ui.setMode('lost');
      this.ui.loading(.18,'正在恢复画面');
      this.release?.();
      clearTimeout(this.restoreTimer);
      this.restoreTimer=setTimeout(()=>{
        if(this.frost)this.ui.error('显示设备已中断','请关闭占用大量显存的其他程序，再重新打开短片。');
      },15000);
    });
    this.canvas.addEventListener('webglcontextrestored',async()=>{
      clearTimeout(this.restoreTimer);
      const seq=++this.serial;
      // Our handler is registered before Three creates its context. Let
      // the renderer rebuild its state and resource tables before any draw.
      await task();
      if(seq!==this.serial)return;
      this.frost=false;
      this.quality.limits(this.canvas.getContext('webgl2'));
      select('advice').hidden=true;
      if(this.film&&this.sound)this.warm(seq,this.compile(),this.resumeMode).catch(e=>this.failure(e));
      else location.reload();
    });
    window.addEventListener('resize',()=>this.resize());
    this.reduced.addEventListener?.('change',()=>{this.previous=-1;this.request();});
    document.addEventListener('visibilitychange',()=>{
      this.previous=-1;
      if(document.hidden){
        this.cancel();
        if(this.mode==='film')this.pause();
      }else{
        this.resize();
        this.request();
      }
    });
    window.addEventListener('pagehide',e=>{
      if(!e.persisted)this.sound?.dispose();
      else if(this.mode==='film')this.pause();
    });
    window.addEventListener('pageshow',e=>{if(e.persisted)this.resize();});
    window.addEventListener('error',e=>this.failure(e.error||e.message));
    window.addEventListener('unhandledrejection',e=>this.failure(e.reason));
  }
  failure(error){
    if(this.frost||this.mode==='error')return;
    console.error(error);
    ++this.serial;++this.pendingSound;
    this.cancel();
    this.sound?.hold();
    this.ui.error('暂时无法放映',error?.advice||GPU);
  }
  configure(cover){
    const size=layout(innerWidth,innerHeight,window.devicePixelRatio,cover);
    const {width,q}=this.quality.select(size,cover);
    const stage=this.film.stage;
    this.layout=size;
    this.gate.style.width=size.widthCSS+'px';
    this.gate.style.height=size.heightCSS+'px';
    if(stage.size.x!==width||stage.quality!==q||Math.abs(stage.camera.aspect-size.aspect)>.00034)
      this.film.resize(width,q,size.aspect);
  }
  resize(){
    clearTimeout(this.resizeTimer);
    this.resizeTimer=setTimeout(()=>{
      if(!this.film||this.frost||(!this.cover&&this.mode!=='film'))return;
      this.configure(this.cover);
      this.quality.reset(performance.now());
      this.previous=-1;this.pending=true;
      this.request();
    },84);
  }
  changeQuality(n){
    this.quality.setChoice(n);
    this.configure(this.cover);
    this.quality.reset(performance.now());
    this.pending=true;this.request();
  }
  async boot(){
    const seq=++this.serial;
    this.ui.loading(.055);
    const fault=__STUDIO__?new URLSearchParams(location.search).get('fault'):null;
    if(__STUDIO__&&fault==='graphics')throw Error('Test: WebGL 2 unavailable');
    const decoder=__STUDIO__&&fault==='sound'?Promise.resolve(null):decodeMaster(sound).catch(e=>{console.warn(e);return null;});
    const ctx=this.canvas.getContext('webgl2',{alpha:false,antialias:false,depth:true,
      stencil:false,powerPreference:'high-performance',premultipliedAlpha:false,preserveDrawingBuffer:false});
    if(!ctx||!(ctx.getExtension('EXT_color_buffer_float')||ctx.getExtension('EXT_color_buffer_half_float')))
      throw Error('WebGL 2 HDR unavailable');
    this.quality.limits(ctx);
    await task(32);
    this.ui.loading(.181);
    const {film,compile,release}=collectPrograms(()=>new Film(this.canvas,{
      width:424,quality:this.compact?.696:.971,detail:this.compact?.706:.912,
      volumeEdge:__STUDIO__&&fault==='compact'?256:Infinity
    }));
    if(seq!==this.serial)return;
    this.film=film;
    this.compile=compile;
    this.release=release;
    const r=film.stage.renderer;
    r.debug.onShaderError=(gl,program,vs,fs)=>{
      throw new Error([gl.getProgramInfoLog(program),gl.getShaderInfoLog(vs),gl.getShaderInfoLog(fs)].filter(Boolean).join(' '));
    };
    if(film.stage.volumeEdge<256)throw Error('3D texture limit '+film.stage.volumeEdge);
    this.ui.loading(.378);
    const ready=compile();
    const decoded=await decoder;
    if(seq!==this.serial)return;
    this.sound=new Soundstage(decoded);
    this.sound.onFinish=()=>{
      if(this.mode==='film'&&!this.frost)this.finish().catch(e=>this.failure(e));
    };
    this.sound.silent=!decoded;
    this.ui.volume(this.sound);
    this.ui.quality(0);
    await this.warm(seq,ready,false);
  }
  async warm(seq,ready,restore){
    this.ui.loading(.477);
    if(ready)await ready;
    if(this.serial!==seq)return;
    this.ui.loading(.55);
    const g=this.film.stage.renderer.getContext();
    if(restore)this.film.resize(424,.785,ASPECT);
    // Visit each optical path before any sound is scheduled, at a small
    // working size. These frames are immediately discarded. The film
    // never captures, encodes, stores or plays back rendered imagery.
    for(let i=0;i<cues.length;i++){
      if(this.serial!==seq||this.frost)return;
      this.film.frame(timeline(cues[i]));
      if(i%4===0||i===cues.length-1){
        this.ui.loading(.55+.407*(i+1)/cues.length);
        const er=g.getError();
        if(er===g.CONTEXT_LOST_WEBGL)return;
        if(er!==g.NO_ERROR)throw Error('WebGL '+er+' @ '+cues[i]);
        await task();
      }
    }
    if(this.serial!==seq)return;
    this.ui.loading(1);
    this.quality.reset(performance.now());
    this.configure(restore!=='film');
    if(restore==='film'){
      this.documentFrame(this.sound.time());
      this.ui.setMode('film');
      this.ui.setActive(false);
      this.ui.flash('画面已恢复，请继续播放');
    }else{
      this.coverFrame();
      this.ui.setMode(restore==='end'?'end':'cover');
    }
    if(this.sound.silent)this.ui.flash('音频未能载入，本次为静音播放',4800);
    this.request();
  }
  coverFrame(){
    const s=this.layout;
    this.film.frame(frontispiece(this.coverSeconds,s.portrait,s.aspect));
  }
  documentFrame(t){
    this.film.frame(timeline(t));
  }

  async enableSound(){
    const s=this.sound;
    if(!s.silent){
      try{
        const unlocked=await Promise.race([s.unlock(),task(2360).then(()=>false)]);
        if(!unlocked)throw Error('Audio device unavailable');
      }catch(e){
        console.warn(e);
        s.silent=true;
        this.ui.flash('音频设备不可用，本次为静音播放',4600);
      }
    }
    this.ui.volume(s);
  }
  async enter(){
    if(!this.cover)return;
    const seq=++this.serial;
    this.cancel();
    this.ui.setMode('opening');
    this.sound.hold(0);
    await Promise.all([this.enableSound(),task(388)]);
    if(seq!==this.serial||this.frost)return;
    this.configure(false);
    this.documentFrame(0);
    this.ui.setMode('film');
    this.quality.reset(performance.now());
    if(!document.hidden){
      this.sound.start(0);
      this.ui.setActive(true,false);
    }else this.ui.setActive(false);
    this.request();
  }
  async play(){
    if(this.mode!=='film'||this.sound.active)return;
    const intent=++this.pendingSound;
    await this.enableSound();
    if(intent!==this.pendingSound||this.mode!=='film'||document.hidden)return;
    let at=this.sound.time();
    if(at>=DURATION)at=0;
    this.sound.start(at);
    this.quality.reset(performance.now());
    this.ui.setActive(true);
    this.request();
  }
  pause(){
    ++this.pendingSound;
    if(this.mode!=='film')return;
    this.sound.hold();
    this.ui.setActive(false);
    this.pending=true;this.request();
  }
  toggle(){
    if(this.mode!=='film')return;
    if(this.sound.active)this.pause();
    else this.play();
  }
  gain(){return this.sound?.quiet?0:this.sound?.volume??0;}
  syncDevice(){
    const s=this.sound;
    if(!s||s.silent||s.quiet||!s.active||s.source)return;
    this.enableSound().then(()=>{
      if(!s.silent&&!s.quiet&&s.active&&!s.source)s.start(s.time());
    });
  }
  mute(){
    const s=this.sound;
    if(!s||s.silent)return;
    s.toggleMute();
    this.syncDevice();
    this.ui.volume(s);
    this.ui.flash(s.quiet?'静音':'声音已开启',930);
  }
  volume(v){
    if(!this.sound||this.sound.silent)return;
    this.sound.setVolume(v,v===0);
    this.syncDevice();
    this.ui.volume(this.sound);
    this.ui.flash('音量 '+Math.round(this.gain()*100)+'%',820);
  }
  async finish(){
    if(this.mode!=='film')return;
    const seq=++this.serial;
    ++this.pendingSound;
    this.cancel();
    this.sound.hold(DURATION);
    this.documentFrame(DURATION);
    this.ui.setMode('closing');
    this.ui.setActive(false,false);
    await task(547);
    if(this.serial!==seq||this.frost)return;
    this.previous=-1;
    this.coverSeconds=0;
    this.configure(true);
    this.coverFrame();
    this.ui.setMode('end');
    this.request();
  }
  advance(now){
    if(this.frost||document.hidden)return;
    if(this.cover){
      const interval=this.previous<0?0:now-this.previous;
      if(this.pending||this.previous<0||interval>1000/30-1.6){
        this.previous=now;
        if(!this.reduced.matches)this.coverSeconds+=clamp(interval*.001,0,.103);
        this.coverFrame();
        this.pending=false;
      }
      if(!this.reduced.matches)this.request();
      return;
    }
    if(this.mode!=='film')return;
    const s=this.sound;
    if(s.source&&s.active&&s.ctx.state!=='running'){
      this.pause();
      this.ui.flash('声音已暂停，请继续播放');
    }
    if(s.active&&this.quality.observe(now,this.frameCost))this.configure(false);
    if(s.active||this.pending){
      const t=s.time();
      if(t>=DURATION&&s.active){this.finish();return;}
      const t0=performance.now();
      this.documentFrame(t);
      this.frameCost=performance.now()-t0;
      this.pending=false;
    }
    if(s.active)this.request();
  }
}

const show=new Cinema();
if(__STUDIO__)import('../io/screening.js').then(m=>m.report(show));
show.boot().catch(e=>show.failure(e));
