import test from 'node:test';
import assert from 'node:assert/strict';
import {Soundstage,speakerTime} from '../src/player/soundstage.js';
import {layout,Quality,PRESETS} from '../src/player/quality.js';
import {Remote} from '../src/player/remote.js';
import {DURATION} from '../src/core/frame.js';
import track from '../src/assets/audio.bin';

test('The gapless stereo master ends on the final sample of the film',()=>{
  // Inspect the MPEG-1 Layer III stream produced by audio/master.py.
  // A count of stored audio frames alone would include the encoder delay.
  const bytes=Buffer.from(track.buffer,track.byteOffset,track.byteLength);
  const rates=[0,32,40,48,56,64,80,96,112,128,160,192,224,256,320,0];
  let offset=0,count=0;
  while(offset<bytes.length){
    const header=bytes.readUInt32BE(offset);
    assert.equal(header>>>17,0x7ffd,'MPEG-1 Layer III frame sync');
    assert.equal((header>>>10)&3,1,'48 kHz clock');
    assert.notEqual((header>>>6)&3,3,'A mono frame entered the stereo master');
    const kbps=rates[(header>>>12)&15];
    assert.ok(kbps>0);
    offset+=3*kbps+((header>>>9)&1);
    count++;
  }
  assert.equal(offset,bytes.length);
  const info=4+32;
  assert.match(bytes.toString('ascii',info,info+4),/^(Xing|Info)$/);
  const flags=bytes.readUInt32BE(info+4);
  assert.equal(flags&3,3);
  assert.equal(bytes.readUInt32BE(info+8),count-1);
  assert.equal(bytes.readUInt32BE(info+12),bytes.length);
  const encoder=info+16+((flags&4)?100:0)+((flags&8)?4:0);
  const trim=bytes.readUIntBE(encoder+21,3);
  const samples=(count-1)*1152-(trim>>>12)-(trim&4095);
  assert.equal(samples,DURATION*48000);
});

const close=(a,b,tolerance=1e-7)=>assert.ok(Math.abs(a-b)<tolerance,a+' vs '+b);
class Output {
  currentTime=2;state='suspended';sources=[];
  getOutputTimestamp(){return {contextTime:this.currentTime-.075,performanceTime:5000};}
  async resume(){this.state='running';}
  createGain(){
    return {gain:{value:1,cancelScheduledValues(){},setValueAtTime(v,t){this.value=v;},linearRampToValueAtTime(v,t){this.value=v;}},connect(){},disconnect(){}};
  }
  createBufferSource(){
    const item={starts:[],stops:[],start(t,p){this.starts.push([t,p]);},stop(t){this.stops.push(t);},connect(){},disconnect(){}};
    this.sources.push(item);
    return item;
  }
}
test('A slow compositor cannot hold the final picture past the transport boundary',async()=>{
  const p=new Soundstage(null,null);
  p.silent=true;
  let ended=0;
  const finish=new Promise(resolve=>{p.onFinish=()=>{ended++;p.hold();resolve();};});
  p.start(115.966);
  p.start(47);
  await new Promise(done=>setTimeout(done,53));
  assert.equal(ended,0);
  p.start(115.975);
  p.hold();
  await new Promise(done=>setTimeout(done,37));
  assert.equal(ended,0);
  p.start(115.979);
  await finish;
  assert.equal(ended,1);
  close(p.time(),116);
  assert.equal(p.endTimer,0);
});
test('The output timestamp is used only within the clock domain',()=>{
  const ring={currentTime:17.5,baseLatency:.012,outputLatency:.087};
  close(speakerTime(ring,9.254),17.401);
  ring.getOutputTimestamp=()=>({contextTime:17.317,performanceTime:7400});
  close(speakerTime(ring,7450),17.367);
  close(speakerTime(ring,9600),17.401);
  ring.getOutputTimestamp=()=>({contextTime:0,performanceTime:0});
  close(speakerTime(ring,7450),17.401);
});
test('Pause, mute and repeated starts share one audible playhead',async()=>{
  const player=new Soundstage({duration:116},Output);
  assert.ok(await player.unlock());
  const ctx=player.ctx;
  player.start(36.32,5000);
  close(player.time(5000),36.32);
  close(ctx.sources[0].starts[0][0],2.016);
  ctx.currentTime+=.597;
  close(player.time(5000),36.826);
  player.setVolume(.55,true,5000);
  close(player.bus.gain.value,0);
  assert.equal(player.source,null);
  ctx.currentTime+=11;
  close(player.time(22000),53.826);
  ctx.currentTime-=.024;
  close(player.time(21980),53.826);
  player.hold(53.826);
  ctx.currentTime=42;
  close(player.time(5000),53.826);
  player.hold(87.429);
  assert.equal(ctx.sources.length,1);
  player.setVolume(.55);
  close(player.bus.gain.value,.55*.55);
  player.start(player.time(5000),5000);
  player.start(81.33);
  ctx.currentTime+=.271;
  close(player.time(5000),81.51);
  player.hold(81.51);
  for(const s of ctx.sources){assert.equal(s.starts.length,1);assert.equal(s.stops.length,1);}
});
test('Silent fallback follows a monotone wall clock up to the last sample',async()=>{
  const player=new Soundstage(null,null);
  assert.equal(await player.unlock(),false);
  player.start(90.327,4000);
  assert.equal(player.time(3200),90.327);
  close(player.time(5560),91.887);
  close(player.time(46000),116);
  player.hold(116);player.start(0,53000);
  close(player.time(57450),4.45);
});
test('A parked muted device cannot slow down playback or change the resume point',async()=>{
  const player=new Soundstage({duration:116},Output);
  await player.unlock();
  player.setVolume(1,true,1000);
  player.start(0,1000);
  for(let i=0;i<82;i++){
    player.ctx.currentTime+=i<30?1:.619;
    close(player.time(1000+i*1000),i);
  }
  player.setVolume(.5,false,82219);
  assert.equal(player.ctx.sources.length,1);
  close(player.source.src.starts[0][1],81.219);
  close(player.time(82221),81.219);
  player.ctx.currentTime+=1.091;
  close(player.time(5000),82.219);
});
test('Zero on the volume rail restores the last nonzero level on unmute',async()=>{
  const p=new Soundstage({duration:116},Output);
  await p.unlock();
  p.setVolume(.23);
  p.start(5,5000);
  p.setVolume(0,true,5010);
  assert.equal(p.quiet,true);
  p.toggleMute(6740);
  close(p.volume,.23);
  close(p.bus.gain.value,.23**2);
  close(p.time(6741),6.73);
  p.toggleMute(6742);p.toggleMute(6790);
  close(p.volume,.23);
});
test('Arrow keys navigate the quality menu and adjust volume without skipping',()=>{
  let selected=3,focus=null,volume=.2;
  const button=i=>({getAttribute:k=>String(i===selected),focus(){focus=this;},tagName:'BUTTON'});
  const children=Array.from({length:4},(_,i)=>button(i));
  const view=Object.assign(Object.create(Remote.prototype),{
    mode:'film',setting:button(-1),options:{hidden:false,children},
    vol:{},wake(){},menu(open){this.options.hidden=!open;},
    show:{gain:()=>volume,volume:n=>{volume=n;}}
  });
  const press=(code,target=focus)=>{
    let stopped=false;
    view.keys({code,target,preventDefault:()=>{stopped=true;}});
    return stopped;
  };
  assert.ok(press('ArrowDown',{}));assert.equal(focus,children[0]);
  assert.ok(press('ArrowUp'));assert.equal(focus,children[3]);
  assert.ok(press('Home'));assert.equal(focus,children[0]);
  assert.ok(press('ArrowRight'));assert.equal(focus,children[1]);
  assert.ok(press('End'));assert.equal(focus,children[3]);
  assert.ok(press('Escape'));assert.equal(focus,view.setting);
  assert.equal(view.options.hidden,true);
  close(volume,.2);
  assert.ok(!press('ArrowRight',view.vol));
  assert.ok(press('ArrowDown',{}));close(volume,.15);
});
test('Film, cover and replay have no timeline or frame-selection shortcuts',()=>{
  const unexpected=()=>assert.fail('A timeline key acted on playback');
  for(const mode of ['film','cover','end']){
    const view=Object.assign(Object.create(Remote.prototype),{
      mode,options:{hidden:true},vol:{},setting:{},wake:unexpected,
      show:new Proxy({},{get:unexpected})
    });
    for(const code of ['ArrowLeft','ArrowRight','Home','End','PageUp','PageDown','Digit0','Comma','Period'])
      for(const shiftKey of [false,true])for(const repeat of [false,true])
        view.keys({target:{tagName:'BODY'},code,shiftKey,repeat,preventDefault:unexpected});
  }
  assert.equal(Soundstage.prototype.seek,undefined);
});
test('Film and cover obey independent gates on phones, desktops, ultrawide monitors',()=>{
  for(const [w,h] of [[320,640],[390,844],[844,390],[1024,768],[640,563],[1536,864],[3440,1440],[3840,2160],[7040,2112]]){
    const movie=layout(w,h,2,false),cover=layout(w,h,2,true);
    close(movie.widthCSS/movie.heightCSS,2.32);
    assert.ok(movie.widthCSS<=w+.001&&movie.heightCSS<=h+.001);
    close(cover.widthCSS,w);close(cover.heightCSS,h);
    assert.equal(!!cover.portrait,w/h<=1.16);
    const q=new Quality();
    for(let i=0;i<PRESETS.length;i++){
      q.setChoice(i);
      const r=q.select(movie);
      assert.equal(r.width%2,0);
      assert.ok(r.width<=2560&&r.width>=410);
    }
  }
});
test('Automatic resolution ignores throttling, downshifts on repeated misses and recovers cautiously',()=>{
  const scale=new Quality();
  let stamp=0;
  const run=(n,dt)=>{for(let i=0;i<n;i++)scale.observe(stamp+=dt);};
  run(40,1000);assert.equal(scale.live,5);
  run(90,37);assert.equal(scale.live,4);
  run(60,16.66667);assert.equal(scale.live,4);
  run(227,16.66667);assert.equal(scale.live,5);
  scale.setChoice(3);
  run(600,52);assert.equal(scale.live,5);
  assert.equal(scale.select(layout(3840,2160,2,false)).width,2560);
});
test('A 30 Hz panel stays steady and a parked tab differs from a busy slow device',()=>{
  function cycle(interval,work,n=122){
    const scale=new Quality(),changes=[];
    for(let i=0;i<n;i++){
      const stamp=interval*i;
      if(scale.observe(stamp,work))changes.push([stamp,scale.live]);
    }
    return changes;
  }
  assert.deepEqual(cycle(1000/30,5),[]);
  assert.deepEqual(cycle(1000,7),[]);
  const busy=cycle(1000,329);
  assert.deepEqual(busy.map(x=>x[1]),[2,0]);
  assert.ok(busy[1][0]<=7000);
  assert.equal(cycle(329,35)[0][1],2);
  assert.ok(cycle(106,54)[0][0]<1550);
  assert.ok(cycle(51,18)[0][0]<1550);
  const scale=new Quality();
  let stamp=0;
  for(let i=0;i<192;i++)scale.observe(stamp+=i%17===0?488:23);
  assert.equal(scale.live,5);
});
test('Render targets fit the hardware viewport and texture limits in either orientation',()=>{
  const quality=new Quality();
  const ctx={MAX_VIEWPORT_DIMS:1,MAX_TEXTURE_SIZE:2,MAX_RENDERBUFFER_SIZE:3,
    getParameter:k=>[null,[2312,1904],2048,4096][k]};
  quality.limits(ctx);
  for(const [w,h] of [[410,1703],[1920,1080],[5120,2160],[3180,4620]]){
    for(const cover of [false,true])for(let i=0;i<PRESETS.length;i++){
      quality.setChoice(i);
      const size=layout(w,h,3,cover),result=quality.select(size,cover);
      assert.ok(result.width<=2048&&result.width%2===0);
      assert.ok(Math.round(result.width/size.aspect)<=1904);
    }
  }
});
