import {clamp} from '../core/motion.js';
import {PRESETS} from './quality.js';

export const select=id=>document.getElementById(id);
function paint(node,ratio){
  node.style.setProperty('--pct',clamp(ratio)*100+'%');
}
function icon(btn,which,action,shortcut){
  btn.querySelector('use').setAttribute('href','#i-'+which);
  if(!action)return;
  btn.setAttribute('aria-label',action);
  btn.title=action+' ('+shortcut+')';
}

export class Remote{
  constructor(show){
    this.show=show;
    this.body=document.body;
    this.mode='loading';
    this.idle=0;
    this.notify=0;
    this.hovering=false;
    this.awake=false;
    this.active=false;
    const full=this.full=select('full'),room=select('room'),speaker=select('speaker');
    this.begin=select('begin');
    this.hud=select('hud');
    this.hint=select('hint');
    this.options=select('options');
    this.setting=select('setting');
    this.play=select('play');
    this.vol=select('volume');
    this.speaker=speaker;
    this.begin.addEventListener('click',()=>show.enter());
    this.play.addEventListener('click',()=>show.toggle());
    this.hud.addEventListener('pointerenter',e=>{
      if(e.pointerType!=='touch'){this.hovering=true;this.wake();}
    });
    this.hud.addEventListener('pointerleave',e=>{
      this.hovering=false;
      if(e.pointerType!=='touch')this.wake();
    });
    this.hud.addEventListener('focusin',()=>this.wake());
    this.hud.addEventListener('focusout',()=>this.idleLater());
    this.hud.addEventListener('pointerup',e=>e.target.closest('button')?.blur());
    room.addEventListener('pointermove',e=>{
      if(e.pointerType!=='touch'&&(e.movementX||e.movementY))this.wake();
    });
    room.addEventListener('pointerleave',()=>{this.hovering=false;this.idleLater();});
    room.addEventListener('pointerdown',e=>{
      if(!e.target.closest('#fidelity'))this.menu(false);
    });
    room.addEventListener('click',e=>{
      if(e.target.closest('button,input,#hud,#advice'))return;
      if(this.mode==='film'){
        this.wake();
        show.toggle();
      }else if(this.mode==='cover'||this.mode==='end')show.enter();
    });
    full.hidden=!document.documentElement.requestFullscreen||!document.fullscreenEnabled;
    const fullScreen=async()=>{
      if(full.hidden)return;
      try{
        if(document.fullscreenElement)await document.exitFullscreen();
        else await document.documentElement.requestFullscreen();
      }catch{this.flash('当前窗口无法进入全屏');}
    };
    full.addEventListener('click',fullScreen);
    document.addEventListener('fullscreenchange',()=>{
      const big=!!document.fullscreenElement;
      icon(full,big?'leave':'full',big?'退出全屏':'全屏','F');
      show.resize();
    });
    this.setting.addEventListener('click',e=>this.menu(this.options.hidden,e.detail===0));
    this.options.addEventListener('click',e=>{
      const opt=e.target.closest('[data-quality]');
      if(!opt)return;
      const n=Number(opt.dataset.quality);
      this.quality(n);
      if(e.detail===0)this.setting.focus({preventScroll:true});
      this.menu(false);
      show.changeQuality(n);
      this.wake();
    });
    select('fidelity').addEventListener('focusout',e=>{
      if(e.relatedTarget&&!e.currentTarget.contains(e.relatedTarget))this.menu(false);
    });
    speaker.addEventListener('click',()=>{show.mute();this.wake();});
    this.vol.addEventListener('input',()=>show.volume(this.vol.valueAsNumber/100));
    document.addEventListener('keydown',e=>this.keys(e));
    select('again').addEventListener('click',()=>location.reload());
  }
  keys(e){
    if(e.metaKey||e.altKey||e.ctrlKey||e.isComposing)return;
    const inFilm=this.mode==='film';
    const onCover=this.mode==='cover'||this.mode==='end';
    if(!inFilm&&!onCover)return;
    const k=e.code,run=this.show;
    if(k==='Tab'){this.wake();return;}
    const target=e.target;
    if(target.tagName==='BUTTON'&&(k==='Space'||k==='Enter'))return;
    const right=k==='ArrowRight',left=k==='ArrowLeft',up=k==='ArrowUp',down=k==='ArrowDown';
    const rangeKey=left||right||up||down||['Home','End','PageUp','PageDown'].includes(k);
    if(target===this.vol&&rangeKey)return;
    if(!this.options.hidden){
      if(k==='Escape'){
        e.preventDefault();this.setting.focus({preventScroll:true});this.menu(false);return;
      }
      if(rangeKey){
        e.preventDefault();
        const items=Array.from(this.options.children);
        let idx=items.indexOf(target);
        if(idx<0)idx=items.findIndex(b=>b.getAttribute('aria-pressed')==='true');
        const to=(up||left)?idx-1:(down||right)?idx+1:
          (k==='Home'||k==='PageUp')?0:items.length-1;
        items[(to+items.length)%items.length].focus();
        return;
      }
    }else if(target===this.setting&&(up||down)){
      e.preventDefault();this.menu(true,true);return;
    }
    if(e.repeat&&!up&&!down){if(k==='Space')e.preventDefault();return;}
    if(k==='Space'||k==='KeyK'||(k==='Enter'&&onCover)){
      if(onCover)run.enter();else run.toggle();
    }else if(k==='KeyF')this.full.click();
    else if(k==='KeyM')run.mute();
    else if(up||down)run.volume(Math.round(clamp(run.gain()+(up?.05:-.05))*100)/100);
    else if(inFilm&&k==='KeyH'){
      e.preventDefault();
      this.menu(false);
      if(this.hud.contains(document.activeElement))document.activeElement.blur();
      this.setAwake(!this.awake);return;
    }else return;
    e.preventDefault();
    this.wake();
  }

  menu(open,focus=false){
    this.options.hidden=!open;
    this.setting.setAttribute('aria-expanded',String(open));
    if(open){
      this.wake();
      if(focus)this.options.querySelector('[aria-pressed=true]')?.focus();
    }
    else this.idleLater();
  }
  quality(n){
    this.setting.textContent=PRESETS[n];
    this.setting.setAttribute('aria-label','画质，'+PRESETS[n]);
    for(const b of this.options.children)b.setAttribute('aria-pressed',String(+b.dataset.quality===n));
  }
  volume(sound){
    const quiet=sound.silent||sound.quiet;
    this.speaker.disabled=this.vol.disabled=sound.silent;
    icon(this.speaker,quiet?'mute':'wave',quiet?'打开声音':'静音','M');
    this.vol.value=quiet?0:Math.round(100*sound.volume);
    this.vol.setAttribute('aria-valuetext',this.vol.value+'%');
    paint(this.vol,this.vol.valueAsNumber/100);
  }
  setAwake(active){
    this.awake=active;
    this.body.dataset.chrome=active?'on':'off';
  }
  wake(){
    if(this.mode!=='film')return;
    this.setAwake(true);
    this.idleLater();
  }
  idleLater(){
    clearTimeout(this.idle);
    if(this.mode!=='film'||!this.active||!this.options.hidden||this.hovering)return;
    this.idle=setTimeout(()=>{
      if(this.hud.contains(document.activeElement)&&document.activeElement.matches(':focus-visible'))return;
      if(this.hud.contains(document.activeElement))document.activeElement.blur();
      this.setAwake(false);
    },1900);
  }
  setActive(playing,visible=true){
    this.active=playing;
    this.body.dataset.active=playing?'yes':'no';
    icon(this.play,playing?'pause':'play',playing?'暂停':'播放','空格');
    if(visible)this.wake();else this.setAwake(false);
  }
  setMode(mode){
    clearTimeout(this.idle);
    this.mode=this.body.dataset.mode=mode;
    this.menu(false);
    this.setAwake(false);
    const home=mode==='cover'||mode==='end';
    this.begin.disabled=!home;
    this.hud.inert=!home&&mode!=='film';
    this.hovering=false;
    if(home){
      const again=mode==='end';
      select('action').textContent=again?'重播':'播放';
      this.begin.setAttribute('aria-label',again?'重新播放短片':'播放短片');
      this.begin.querySelector('.glyph use').setAttribute('href',again?'#i-replay':'#i-play');
      this.begin.querySelector('.glyph').style.fill=again?'none':'';
    }
  }
  loading(amount,status){
    select('loading').style.setProperty('--progress',clamp(amount));
    if(status)select('status').textContent=status;
  }
  flash(text,ms=1700){
    clearTimeout(this.notify);
    this.hint.textContent=text;
    this.hint.classList.add('live');
    this.notify=setTimeout(()=>{
      this.hint.classList.remove('live');
      this.notify=setTimeout(()=>{this.hint.textContent='';},210);
    },ms);
  }
  error(title,detail){
    this.setMode('error');
    select('advice').hidden=false;
    select('notice').textContent=title;
    select('reason').textContent=detail;
  }
}
