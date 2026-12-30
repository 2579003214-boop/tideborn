// Transport for a single stereo master. The audible time at the speakers
// drives the camera. No requestAnimationFrame counter or timer accumulates.
import {DURATION} from '../core/frame.js';
import {clamp} from '../core/motion.js';

const FLANK=.011;
export async function decodeMaster(data){
  const Offline=window.OfflineAudioContext||window.webkitOfflineAudioContext;
  if(!Offline)throw Error('浏览器不支持 Web Audio');
  const decoder=new Offline(2,1,48000);
  // decodeAudioData consumes its argument. Keep the embedded source intact.
  const buffer=await decoder.decodeAudioData(data.slice().buffer);
  if(buffer.numberOfChannels!==2||Math.abs(buffer.duration-DURATION)>.109)
    throw Error('立体声主轨长度异常');
  return buffer;
}
function level(param,value,now,fade=.014){
  param.cancelScheduledValues(now);
  param.setValueAtTime(param.value,now);
  param.linearRampToValueAtTime(value,now+fade);
}
export function speakerTime(ctx,now){
  const pos=ctx.currentTime;
  const stamp=ctx.getOutputTimestamp?.();
  if(stamp&&stamp.performanceTime>0){
    const audible=stamp.contextTime+(now-stamp.performanceTime)*.001;
    if(Number.isFinite(audible)&&audible>pos-.42&&audible<pos+.082)
      return Math.min(pos,audible);
  }
  const latency=clamp((ctx.outputLatency||0)+(ctx.baseLatency||0),0,.23);
  return pos-latency;
}

export class Soundstage{
  constructor(buffer,Audio=globalThis.AudioContext||globalThis.webkitAudioContext){
    this.buffer=buffer;
    this.Audio=Audio;
    this.ctx=null;
    this.bus=null;
    this.source=null;
    this.silent=false;
    this.volume=1;
    this.audibleLevel=1;
    this.muted=false;
    this.offset=0;
    this.mark=0;
    this.pausedAt=0;
    this.active=false;
    this.lastTime=0;
    this.onFinish=null;
    this.endTimer=0;
  }
  setVolume(v,muted=false,now=performance.now()){
    const wasQuiet=this.quiet;
    const switchClock=this.active&&!this.silent&&wasQuiet!==(muted||v<=0);
    const at=switchClock?this.time(now):0;
    this.volume=clamp(v);
    if(this.volume>0)this.audibleLevel=this.volume;
    this.muted=muted;
    if(this.bus)level(this.bus.gain,this.muted?0:this.volume*this.volume,this.ctx.currentTime);
    if(switchClock)this.start(at,now);
  }
  get quiet(){return this.muted||this.volume===0;}
  toggleMute(now=performance.now()){
    this.setVolume(this.audibleLevel,!this.quiet,now);
  }
  // Called directly in the user gesture, including after returning to a tab.
  async unlock(){
    if(this.silent||!this.buffer||!this.Audio){this.silent=true;return false;}
    if(!this.ctx||this.ctx.state==='closed'){
      const ctx=this.ctx=new this.Audio({latencyHint:'interactive'});
      this.bus=ctx.createGain();
      this.bus.gain.value=this.quiet?0:this.volume*this.volume;
      this.bus.connect(ctx.destination);
    }
    if(this.ctx.state!=='running')await this.ctx.resume();
    return this.ctx.state==='running';
  }
  stopSource(){
    clearTimeout(this.endTimer);this.endTimer=0;
    const item=this.source;
    if(!item)return;
    this.source=null;
    const now=this.ctx.currentTime;
    if(now<=this.mark){
      item.src.stop(now);
    }else{
      level(item.edge.gain,0,now,FLANK);
      item.src.stop(now+FLANK+.002);
    }
  }
  // The browser may present a final video callback long after the audio
  // reached its end. Schedule one independent check against the same
  // playhead. The timer is only a wake-up signal, never a second clock.
  checkEnd(remaining){
    if(!this.active||!this.onFinish)return;
    this.endTimer=setTimeout(()=>{
      this.endTimer=0;
      if(!this.active||!this.onFinish)return;
      const left=DURATION-this.time();
      if(left>0)this.checkEnd(this.source&&this.ctx.state!=='running'?Math.max(.31,left):left);
      else this.onFinish();
    },Math.max(5,Math.ceil(1000*remaining)));
  }
  start(at,now=performance.now()){
    const t=clamp(at,0,DURATION);
    this.stopSource();
    this.offset=this.lastTime=this.pausedAt=t;
    this.active=t<DURATION;
    if(!this.active)return;
    // A silent Web Audio graph may be parked or serviced at a reduced
    // rate. Stay on the monotonic clock while muted. Restoring the gain
    // schedules a fresh source at the exact film position just displayed.
    if(this.silent||this.quiet||!this.ctx||this.ctx.state!=='running'){
      this.mark=now*.001;
      this.checkEnd(DURATION-t);
      return;
    }
    const ctx=this.ctx;
    const src=ctx.createBufferSource();
    const edge=ctx.createGain();
    edge.connect(this.bus);
    src.buffer=this.buffer;src.connect(edge);
    const when=this.mark=ctx.currentTime+.016;
    edge.gain.setValueAtTime(0,when);
    edge.gain.linearRampToValueAtTime(1,when+FLANK);
    src.onended=()=>{src.disconnect();edge.disconnect();};
    src.start(when,Math.min(t,this.buffer.duration));
    this.source={src,edge};
    this.checkEnd(DURATION-t+.016);
  }
  time(now=performance.now()){
    if(!this.active)return this.pausedAt;
    const out=this.source?speakerTime(this.ctx,now):now*.001;
    const t=this.offset+out-this.mark;
    this.lastTime=clamp(t,this.lastTime,DURATION);
    return this.lastTime;
  }
  hold(at=this.time()){
    this.stopSource();
    this.pausedAt=this.lastTime=clamp(at,0,DURATION);
    this.active=false;
    return this.pausedAt;
  }
  dispose(){
    this.hold();
    if(this.ctx&&this.ctx.state!=='closed')this.ctx.close().catch(()=>{});
  }
}
