import {clamp} from '../core/motion.js';
import {ASPECT} from '../core/gpu.js';

// Width is expressed in physical pixels. The cover opens the top and
// bottom of the lens. The exposed film gate never changes with the window.
export function layout(width,height,pixelRatio,cover){
  const w=Math.max(1,width),h=Math.max(1,height);
  const a=cover?clamp(w/h,.36,3.76):ASPECT;
  const widthCSS=Math.min(w,h*a);
  const heightCSS=widthCSS/a;
  const pixels=widthCSS*clamp(pixelRatio||1,1,3);
  return {widthCSS,heightCSS,pixels,aspect:a,portrait:cover&&a<=1.16?1:0};
}
const levels=[
  {w:672,q:.447},{w:832,q:.554},{w:1056,q:.687},
  {w:1256,q:.817},{w:1512,q:.967},{w:1840,q:1.067},
  {w:2128,q:1.114},{w:2560,q:1.176}
];
export const PRESETS=['自动','流畅','高清','精细'];
export class Quality{
  constructor({compact=false}={}){
    this.compact=compact;
    this.live=compact?3:5;
    this.choice=0;
    this.maxWidth=this.maxHeight=Infinity;
    this.reset();
  }
  reset(stamp=0){
    this.freeze=stamp+864;
    this.samples=[];
    this.last=-1;
    this.headroom=0;
    this.overload=0;
    this.severe=0;
    this.delayed=0;
    this.misses=0;
  }
  limits(gl){
    const [w,h]=gl.getParameter(gl.MAX_VIEWPORT_DIMS);
    const max=Math.min(gl.getParameter(gl.MAX_TEXTURE_SIZE),gl.getParameter(gl.MAX_RENDERBUFFER_SIZE));
    this.maxWidth=Math.min(w,max);
    this.maxHeight=Math.min(h,max);
  }
  setChoice(k){
    this.choice=clamp(k|0,0,PRESETS.length-1);
    this.reset();
  }
  select(size,cover=false){
    let tier=this.choice===0?this.live:[0,2,5,7][this.choice];
    if(cover)tier=Math.min(this.compact?3:5,tier);
    const {w,q}=levels[tier];
    // Bound total pixel count, including tall phone and tablet layouts.
    const factor=Math.min(1,Math.sqrt(size.aspect/ASPECT)*(cover?1.071:1));
    const want=size.pixels*(this.choice===3?1.266:this.choice===1?1:1.089);
    const minWidth=Math.min(Math.max(560,size.pixels),this.compact?738:998);
    const width=2*Math.round(Math.min(Math.max(want,minWidth),w*factor)/2);
    const limit=2*Math.floor(Math.min(this.maxWidth,this.maxHeight*size.aspect)*.5);
    return {width:Math.min(limit,Math.max(256,width)),q,tier};
  }
  // Only count presented frames in a continuous run. Browser throttling,
  // scrubbing, context changes and one-off GC pauses are not workloads.
  observe(stamp,work=0){
    const dt=this.last<0?0:stamp-this.last;
    this.last=stamp;
    if(this.choice||dt<2||stamp<this.freeze)return false;
    // A parked compositor often reports precisely one callback per second.
    // Real stalls can be as long, but then command submission is also slow.
    if(dt>822&&work<.174*dt){
      this.severe=this.delayed=this.misses=0;
      return false;
    }
    this.severe=dt>81?this.severe+1:0;
    this.delayed=dt>205?this.delayed+1:0;
    this.misses=dt>49?this.misses+1:0;
    this.samples.push(Math.min(dt,164));
    let change=0;
    if(this.delayed>=3)change=-3;
    else if(this.severe>=5)change=-2;
    else if(this.misses>=11)change=-1;
    else if(this.samples.length>=32){
      const a=this.samples.sort((a,b)=>a-b);
      const mean=a.slice(2,29).reduce((v,q)=>v+q,0)/27;
      this.samples=[];
      const low=a[16]>34.85||mean>36.5||a[26]>45;
      this.overload=low?this.overload+1:0;
      this.headroom=a[26]<18.71&&mean<17.72?this.headroom+1:0;
      if(mean>42||this.overload>=2)change=-1;
      else if(this.headroom>=7)change=1;
    }
    if(!change)return false;
    const next=clamp(this.live+change,0,this.compact?5:7);
    if(next===this.live){
      this.samples=[];this.severe=this.delayed=this.misses=0;
      return false;
    }
    this.live=next;
    this.reset(stamp);
    this.freeze=stamp+(change<0?729:2541);
    return true;
  }
}
