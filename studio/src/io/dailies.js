import {Film} from '../core/film.js';
import {ASPECT} from '../core/gpu.js';
import {DURATION} from '../core/frame.js';
import {timeline} from '../shots/timeline.js';
import {frontispiece} from '../shots/cover.js';
import {auditFFT} from './laboratory.js';
import {profile} from './performance.js';
import {survey} from './survey.js';
import {exposureCheck} from './exposureCheck.js';
import {repeatability} from './repeatability.js';
import {cloudTrial,skyStudy} from './skyStudy.js';
import {marchVariant,compareMarch} from './skyPath.js';
import {bench} from './bench.js';
import {cost} from './cost.js';
import {birdOrientation} from '../creatures/tern.js';
import {V,V2,V4,X,Y,Z,rotate,DEG,clamp,mix} from '../core/motion.js';

function tune(f,params){
  if(f.ingress&&params.has('pupilOnly'))return f.ingress;
  if(f.crown&&params.has('shutPupil'))f.crown.entry=0;
  if(f.crown&&params.has('wetPupil'))f.crown.entry=1;
  if(f.ingress&&params.has('transmitted')){
    const allowed=params.get('transmitted').split(',');
    for(const name of ['bubbles','plankton','seed'])if(!allowed.includes(name))f.ingress[name]=null;
    if(!allowed.includes('beams'))f.ingress.beams=0;
  }
  if(f.shutter&&params.has('shutter'))f.shutter*=+params.get('shutter');
  if(f.shutter&&params.has('motionMap'))f.showTravel=+params.get('motionMap');
  if(f.memory&&params.has('remember')){
    const [roll=0,spread=.379,pitch=0,bank=0,phase=0,gold=1.22,scale=1,dawn=1.11]=params.get('remember').split(',').map(Number);
    const w=f.memory;
    w.rotation.multiply(rotate(Z,pitch)).multiply(rotate(X,roll));
    w.bank=bank;w.spread=spread;w.phase+=phase;w.gold=gold;w.scale*=scale;w.glow=dawn;
  }
  if(params.has('self')&&f.memory)f.memory.alpha=+params.get('self');
  if(f.quill&&params.has('varnish')){
    const [height=1,rings=1]=params.get('varnish').split(',').map(Number);
    Object.assign(f.quill,{height,rings});
  }
  if(f.leaf&&params.has('leaf'))f.leaf.fromArray(params.get('leaf').split(',').map(Number));
  if(f.air){
    if(params.has('indirect'))f.air.indirect=!!Number(params.get('indirect'));
    if(params.has('tele'))f.air.focus=!!Number(params.get('tele'));
    for(const key of ['cloud','wind','cirrus','luminous','eclipse','solar','base','top','aureole','scale','key','horizon','diamond']){
      const entry=params.get('a'+key);
      if(entry)(f.air[key]??=V4()).fromArray(entry.split(',').map(Number));
    }
  }
  for(const key of ['fov','roll','clock','beams','aperture','circle','bloom','streak','distort',
    'focus','exposure','saturation','fringe','surface','contrast','vignette','grain','threshold',
    'brightness','flash','fade','dawn','power','sunSize','shiftX','shiftY','region','scatter','pearls']) {
    if(params.has(key))f[key]=+params.get(key);
  }
  for(const key of ['eye','at','sun','horizon','deep','veil','key','haze','ambient','tint','lift','ember','haar']) {
    if(params.has(key)&&f[key])f[key].fromArray(params.get(key).split(',').map(Number));
  }
  if(params.has('shadow'))f.shadow=!!Number(params.get('shadow'));
  if(f.coast)for(const k of ['glow','fog','light','sky','surf']){
    if(params.has('c'+k))f.coast[k]=+params.get('c'+k);
  }
  if(f.sea){
    for(const k of ['strength','chop','deep','crest']){
      if(params.has('m'+k))f.sea[k].fromArray(params.get('m'+k).split(',').map(Number));
    }
    for(const k of ['large','time','reflection','foam','fog','rough','angle','center','radius']){
      if(params.has('m'+k))f.sea[k]=+params.get('m'+k);
    }
    if(params.has('mfft'))f.sea.fft=!!Number(params.get('mfft'));
    if(params.has('mmirror'))f.sea.mirror=!!Number(params.get('mmirror'));
  }
  if(f.breach)for(const k of ['wave','froth','mist','spray','shell','drops','light','size','layers','blend','time','inspect','bow']){
    if(params.has('j'+k))f.breach[k]=+params.get('j'+k);
  }
  if(f.window){
    if(f.bubbles&&params.has('pearlLight'))f.bubbles.light=+params.get('pearlLight');
    if(params.has('gilt'))f.window.gold=+params.get('gilt');
    if(params.has('window'))f.window.light.fromArray(params.get('window').split(',').map(Number));
    if(params.has('tide'))f.window.strength.fromArray(params.get('tide').split(',').map(Number));
  }
  if(params.has('dust')){
    const [light=1,size=1,scale=1,density=.83,warm=.13,focus=1,shutter=.68]=params.get('dust').split(',').map(Number);
    f.plankton=light?{...f.plankton,light,size,scale,density,warm,focus,shutter}:null;
  }
  if(params.has('solo')){
    const solo=params.get('solo').split(',');
    for(const k of ['whale','companions','reef','fish','bubbles','plankton','sea','school','jellies','wake','threads','seed','coast'])if(!solo.includes(k))f[k]=null;
  }
  if(params.has('light')){
    const [light=2.9,halo=1.75,flare=.45,tail=1,width=1,curl=.398,sparks=.83,size=1]=params.get('light').split(',').map(Number);
    f.seed={...f.seed,light,halo,flare,tail,width,curl,sparks,size};
  }
  if(f.whale) {
    if(params.has('unspool'))f.whale.unspool=+params.get('unspool');
    if(params.has('silk'))f.whale.silk=+params.get('silk');
    if(params.has('tumble')){
      const [pitch=0,yaw=0,roll=0]=params.get('tumble').split(',').map(Number);
      const w=f.whale;
      w.rotation=rotate(Y,w.yaw+yaw).multiply(rotate(Z,w.pitch+pitch)).multiply(rotate(X,w.roll+roll));
    }
    for(const k of ['drive','bank','turn','sweep','phase','pitch','yaw','spread','curl','pattern','wet','awake','gold','flame','open','lid','fever','shatter','glint','curiosity','lookX','lookY'])if(params.has(k))f.whale[k]=+params.get(k);
    if(params.has('bankroll'))f.whale.roll=+params.get('bankroll');
    if(params.has('front'))f.whale.front=+params.get('front');
    if(params.has('chart'))f.whale.chart=+params.get('chart');
  }
  if(params.has('lock'))f.track=null;
  if(params.has('pod'))f.companions=+params.get('pod');
  f.debug=params.get('debug');
  if(params.has('optical'))f.optical=V4().fromArray(params.get('optical').split(',').map(Number));
  if(params.has('colony')&&f.terns)f.terns.scale=+params.get('colony');
  if(f.dew){
    for(const k of ['stretch','a','b','c','d'])if(params.has('d'+k))f.dew[k]=+params.get('d'+k);
    for(const k of ['heart','glass'])if(params.has(k))f.dew[k].fromArray(params.get(k).split(',').map(Number));
    if(params.has('nobeads'))f.dew.extras=null;
    if(params.has('sphere'))f.dew.visible=!!Number(params.get('sphere'));
  }
  if(f.reef)for(const k of ['glow','coral','flowers','far','light','flora','haze']){
    if(params.has('h'+k))f.reef[k]=+params.get('h'+k);
  }
  if(params.has('rift'))f.rift=V4().fromArray(params.get('rift').split(',').map(Number));
  if(f.wake)for(const k of ['thread','fleck','width','warm','glass']){
    if(params.has('w'+k))f.wake[k]=+params.get('w'+k);
  }
  if(f.school)for(const k of ['glint','time','light','lod','fire','pulse']){
    if(params.has('s'+k))f.school[k]=+params.get('s'+k);
  }
  if(params.has('fish')){
    const [phase=.47,drive=.43,turn=.2,yaw=0,pitch=.08,roll=.032,lod=3,l=1.823]=params.get('fish').split(',').map(Number);
    f.school={...f.school,compose:(f,school)=>{
      const p=f.eye.clone().lerp(f.at,1.63/f.eye.distanceTo(f.at));
      const q=birdOrientation(V(Math.cos(yaw),0,Math.sin(yaw)),roll,pitch);
      school.put(p,q,l,phase,drive,turn,.531,.031,.939,1,lod);
    }};
  }
  if(f.jellies){
    for(const k of ['glow','reply','relay','far','time','only','emphasis']){
      if(params.has('j'+k))f.jellies[k]=+params.get('j'+k);
    }
  }
  if(f.bubbles){
    for(const k of ['tube','volume','light','time'])if(params.has('b'+k))f.bubbles[k]=+params.get('b'+k);
    if(params.has('notube'))f.bubbles.filament=false;
  }
  if(f.crown){
    if(params.has('seal'))f.crown.seal=!!Number(params.get('seal'));
    for(const k of ['warp','spin','ripple','reflection','time','view','landing'])if(params.has('r'+k))f.crown[k]=+params.get('r'+k);
    if(params.has('refract'))f.crown.refraction=V4().fromArray(params.get('refract').split(',').map(Number));
  }
  if(params.has('herald')){
    const [phase=0,stroke=.622,bank=-.527,yaw=2.71,pitch=.041,scale=1.241,trim=.22,lid=1,light=1,gold=1.72,nod=0,glance=0]=params.get('herald').split(',').map(Number);
    const center=f.eye.clone().lerp(f.at,1.63/f.eye.distanceTo(f.at));
    f.herald={position:center,rotation:birdOrientation(V(Math.cos(yaw),0.,Math.sin(yaw)),bank,pitch),
      size:scale,phase,stroke,bank,trim,lid,light,gold,nod,glance};
    f.terns=null;
    f.shadow=true;
    f.shadowAt=center;f.shadowWidth=2.011*scale;
  }
  if(params.has('tern')){
    const [phase=0,strength=.833,bank=.32,yaw=.3,pitch=.18,scale=1,dark=0,level=2]=params.get('tern').split(',').map(Number);
    f.terns={compose:(f,flock)=>{
      const center=f.eye.clone().lerp(f.at,1.63/f.eye.distanceTo(f.at));
      const group=[flock.far,flock.near,flock.hero][level];
      group.put(center,birdOrientation(V(Math.cos(yaw),0.,Math.sin(yaw)),bank,pitch),scale,phase,strength,.22,bank,0,dark);
    }};
  }
  return f;
}

export function inspect(canvas,params) {
  const start=performance.now(),probe=params.has('measure');
  const width=+(params.get('w')||1280),quality=+(params.get('q')||1);
  const info=document.querySelector('output');
  const sheets=params.has('sheet')?params.get('sheet').split(',').map(Number):null;
  const film=new Film(canvas,{width,quality,detail:+(params.get('lod')||.88),
    volumeEdge:+params.get('volumeEdge')||Infinity});
  const stage=film.stage;
  if(params.has('dryPupil'))film.chalice.update=()=>{};
  if(params.has('compareMarch'))return compareMarch(film,info,params);
  if(params.has('gap'))marchVariant(film,params,+params.get('gap'));
  if(params.has('cloudTest')||params.has('skyStudy')){
    const trial=cloudTrial(film,params);
    if(params.has('skyStudy'))return skyStudy(film,params,info,trial);
  }
  const initialized=performance.now()-start;
  const mask=document.createElement('style');
  mask.textContent='#screen{position:absolute;left:50%;top:50%;width:min(100vw,232vh);height:auto;transform:translate(-50%,-50%)}body{background:#070708}output{color:#708185}';
  document.head.append(mask);
  let t=+(params.get('t')??57),rate=+(params.get('play')||0);
  let tickRequest=0,prev=performance.now();
  let ms=[], frames=0;
  const limit=+(params.get('until')||116);
  const frame=(at)=>{
    const f=tune(params.has('cover')?frontispiece(at,+(params.get('portrait')||0)):timeline(at,Object.fromEntries(params)),params);
    const stats=film.frame(f);
    return {f,stats};
  };
  function draw(now){
    const before=performance.now();
    const {f,stats}=frame(t);
    if(!rate||frames++%14===0){
      const fps=ms.length?(1000*ms.length/ms.reduce((a,b)=>a+b,0)).toFixed(1):'—';
      info.textContent=t.toFixed(3)+' s   /   '+f.shot+'     ·     '+stage.size.x+' × '+stage.size.y+'     ·     '+stats.triangles.toLocaleString()+' △     ·     '+stats.calls+' calls     ·     '+fps+' fps';
      if(params.has('auditFFT'))info.textContent=auditFFT(film,f);
      if(probe&&!rate){
        const gl=stage.renderer.getContext(),cpu=performance.now()-before;
        // A single-pixel barrier makes the first-use compilation visible.
        gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));
        info.textContent+='   init '+initialized.toFixed(1)+'ms  setup '+cpu.toFixed(1)+'ms  gpu-ready '+(performance.now()-before).toFixed(1)+'ms';
      }
    }
    document.body.dataset.ready='true';
  }
  if(params.has('meter'))return profile(film,frame,info,t,params);
  if(params.has('survey'))return survey(film,frame,info,params);
  if(params.has('apertureCheck'))return exposureCheck(film,frame,info,params);
  if(params.has('repeat'))return repeatability(film,frame,info,params);
  if(params.has('bench'))return bench(film,frame,info,params);
  if(params.has('cost'))return cost(film,frame,info,params);
  if(sheets) {
    const columns=+(params.get('cols')||2), rows=Math.ceil(sheets.length/columns);
    const screen=document.createElement('canvas');
    canvas.style.display='none';
    const W=stage.size.x,H=stage.size.y;
    screen.width=columns*W;
    screen.height=rows*H;
    screen.style.width='100%';screen.style.height='auto';
    const ctx=screen.getContext('2d');
    document.body.appendChild(screen);
    info.style.display='none';
    sheets.forEach((at,i)=>{
      const x=(i%columns)*W,y=Math.floor(i/columns)*H;
      const {f}=frame(at);
      ctx.drawImage(canvas,x,y);
      ctx.font=Math.round(W*.023)+'px Consolas';
      ctx.fillStyle='rgba(0,0,0,.45)';
      ctx.fillRect(x,y,W*.204,W*.033);
      ctx.fillStyle='#b9cfd5';
      ctx.fillText(at.toFixed(2)+'  '+f.shot,x+6,y+W*.024);
    });
    document.body.dataset.ready='true';
    return;
  }
  function tick(now){
    let delta=Math.max(0,now-prev);
    prev=now;
    if(delta>0){ms.push(delta);if(ms.length>60)ms.shift();}
    if(rate){
      t+=Math.min(.27,delta/1000)*rate;
      if(t>=limit){rate=0;t=limit;}
      draw(now);
      tickRequest=rate?requestAnimationFrame(tick):0;
    }
  }
  function resume(){
    prev=performance.now();
    if(tickRequest)cancelAnimationFrame(tickRequest);
    if(rate)tickRequest=requestAnimationFrame(tick);
  }
  draw();resume();
  addEventListener('keydown',e=>{
    e.preventDefault();
    if(e.code==='Space'){rate=rate?0:e.shiftKey?.5:1;resume();}
    if(e.code==='ArrowLeft')t=clamp(t-(e.shiftKey?1:e.altKey?1/60:.1),0,DURATION);
    if(e.code==='ArrowRight')t=clamp(t+(e.shiftKey?1:e.altKey?1/60:.1),0,DURATION);
    if(e.code==='KeyH')info.hidden=!info.hidden;
    if(e.code==='KeyA')t=clamp(t-5,0,DURATION);
    if(e.code==='KeyD')t=clamp(t+5,0,DURATION);
    draw();
  });
}
