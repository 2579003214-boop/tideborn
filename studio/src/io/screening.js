// In-browser screening instruments. Only present in the --meter build.
// Reads the same transport and graphics path as the standalone film.
export function report(show){
  const panel=document.createElement('output');
  panel.setAttribute('aria-label','时钟检查');
  panel.style.cssText='position:fixed;top:4px;left:8px;background:#01070eb8;color:#cfe2ea;font:12px/15px Consolas,monospace;text-align:left;white-space:pre;padding:6px;pointer-events:none;z-index:9;';
  document.body.appendChild(panel);
  const options=new URLSearchParams(location.search);
  if(options.has('reset'))contextCheck(show);
  if(options.has('framebuffers'))checkTargets(show);
  const print=x=>Number.isFinite(x)?x.toFixed(3):'–';
  const samples=[],submissions=[],shots=[];
  let at=null,begin=0,clock=0,n=0,last=0,display=0,mode='',previousName=null;
  const visits=new Set();
  const summarize=(times)=>{
    const a=times.slice().sort((a,b)=>a-b);
    return [10,50,95,100].map(v=>print(a[Math.floor((a.length-1)*v/100)])).join(' / ');
  };
  const setup=performance.now();
  function sample(t,status){
    const stage=show.film.stage,r=stage.renderer,s=show.sound;
    const time=performance.now();
    if(!begin){begin=status;last=status;clock=s.ctx?.currentTime||0;}
    if(n>0)samples.push(time-last);
    if(n>0&&status)submissions.push(time-status);
    n++;last=time;
    if(time-display>445||t>=116){
      const gl=r.getContext();
      const device=s.ctx?.currentTime||0;
      const wall=(time-begin)*.001;
      const period=Date.now()/1000;
      const seen=shots[shots.length-1];
      if(!seen||wall-seen.wall>7.97)shots.push({wall,t,device,period});
      display=time;
      panel.textContent=[
        'wall '+print(wall)+'    movie '+print(t)+'    audio '+print(device-clock)+'    drift '+print(t-wall)+'   '+(s.ctx?.state??'no device')+'   '+(s.source?'speakers':'muted')+'   '+document.visibilityState,
        stage.size.toArray().join('×')+'   q'+stage.quality+'    '+n+' frames   '+print(n/Math.max(.001,wall))+' Hz   GL '+gl.getError()+'   '+r.info.programs.length+' programs   '+r.info.memory.textures+' textures',
        'interval  p10 · p50 · p95 · max     '+summarize(samples.slice(-339)),
        'submit    p10 · p50 · p95 · max     '+summarize(submissions.slice(-339)),
        'wall / film   '+shots.map(x=>Math.round(x.wall)+'/'+Math.round(x.t)).join('  '),
        'chapter starts   '+visits.size+'   '+previousName+'  '+(s.ctx?.sampleRate||0)+' Hz'
      ].join('\n');
      if(t>=116)panel.dataset.screened='true';
    }
  }
  const documentFrame=show.documentFrame.bind(show);
  show.documentFrame=t=>{
    const before=performance.now();
    if(show.film&&!at){
      const old=show.film.frame.bind(show.film);
      show.film.frame=f=>{
        previousName=f.shot;
        visits.add(f.shot);
        return old(f);
      };
      at=1;
    }
    documentFrame(t);
    if(t===0&&show.mode==='opening'){
      n=0;display=0;begin=last=performance.now();clock=show.sound.ctx?.currentTime||0;
      shots.length=samples.length=submissions.length=0;
      visits.clear();visits.add(previousName);
    }else if(t>0)sample(t,before);
  };
  const cover=show.coverFrame.bind(show);
  show.coverFrame=()=>{
    cover();
    if(!mode){
      mode='start';
      const stage=show.film.stage;
      const gl=stage.renderer.getContext();
      panel.textContent='Prepared in '+print((performance.now()-setup)/1000)+' s   '+stage.renderer.info.programs.length+' programs   '+(show.sound.buffer?.duration??'silent')+' s   '+stage.size.toArray().join('×')
        +'    Max 2D '+gl.getParameter(gl.MAX_TEXTURE_SIZE)+' / 3D '+stage.volumeEdge+' / vertex '+gl.getParameter(gl.MAX_VERTEX_TEXTURE_IMAGE_UNITS);
      // Low-level audition for clock tests. No effect outside this test page.
      if(options.has('gain'))show.sound.setVolume(Math.min(.05,Math.max(.0,+options.get('gain'))),false);
      show.ui.volume(show.sound);
    }
  };
}

// The rehearsal path can check every off-screen destination on demand.
// Limit the number of reports so a single failing pass is easy to locate.
function checkTargets(show){
  const probed=new WeakSet();
  const inspect=()=>{
    if(!show.film)return;
    const r=show.film.stage.renderer;
    if(probed.has(r))return;
    probed.add(r);
    const bind=r.setRenderTarget.bind(r);
    const g=r.getContext(),reported=new Set();
    r.setRenderTarget=(target,face,mip)=>{
      bind(target,face,mip);
      if(g.isContextLost()||!target||reported.size>=10)return;
      const status=g.checkFramebufferStatus(g.FRAMEBUFFER);
      if(status===g.FRAMEBUFFER_COMPLETE)return;
      const key=target.texture.uuid.slice(0,8)+'/'+(face||0);
      if(reported.has(key))return;
      reported.add(key);
      let field='unknown';
      for(const [group,item] of Object.entries(show.film)){
        if(!item||typeof item!=='object')continue;
        for(const [name,t] of Object.entries(item))if(t===target)field=group+'.'+name;
      }
      const a=target.depthTexture?.image;
      const detail=[status.toString(16),field,key,target.width,target.height,a?.width,a?.height,
        target.textures.length,show.mode,show.film.stage.size.x];
      const stack=String(new Error().stack).split('\n').slice(2,7).join(' ');
      console.warn('incomplete '+detail.join(' ')+' '+stack);
    };
  };
  new MutationObserver(inspect).observe(document.body,{attributes:true,attributeFilter:['data-mode']});
}

// Ask the browser to revoke and return *only* this rehearsal canvas.
// The extension is obtained on demand and is never in release builds.
function contextCheck(show){
  const box=document.createElement('div');
  box.style.cssText='position:fixed;right:8px;top:6px;z-index:40;color:white;font:12px/18px Consolas;background:#070d18e6;padding:7px';
  const action=document.createElement('button'),status=document.createElement('pre');
  action.textContent='模拟显示中断';
  action.type='button';
  action.style.cssText='padding:4px 11px;border:1px solid #8af;font:12px system-ui';
  box.id='contextTest';
  box.append(action,status);document.body.appendChild(box);
  let ext=null,armed=false,n=0;
  let cleanup=()=>{};
  const log=t=>{status.textContent+=t+'\n';};
  const info=label=>{
    const s=show.sound;
    log(label+' '+show.mode+' @ '+s?.time().toFixed(4)+(s?.active?' ▶':' ❚❚'));
  };
  action.addEventListener('click',()=>{
    if(!show.film||!show.sound||armed)return;
    ext=show.film.stage.renderer.getContext().getExtension('WEBGL_lose_context');
    if(!ext){log('extension unavailable');return;}
    armed=true;action.disabled=true;
    info(++n+' requested');
    ext.loseContext();
  });
  show.canvas.addEventListener('webglcontextlost',()=>{
    if(!armed)return;
    info('lost');
    setTimeout(()=>ext.restoreContext(),611);
  });
  show.canvas.addEventListener('webglcontextrestored',()=>{
    if(armed)info('restore event');
    if(armed&&new URLSearchParams(location.search).has('calls')){
      const g=show.film.stage.renderer.getContext();
      const restore=[],hits={};
      for(const name of Object.keys(Object.getPrototypeOf(g))){
        if(typeof g[name]!=='function'||name==='getError')continue;
        const fn=g[name];
        restore.push(()=>{delete g[name];});
        g[name]=function(...args){
          const result=fn.apply(g,args);
          const error=g.getError();
          if(error){
            hits[name+':'+error]=(hits[name+':'+error]||0)+1;
            if(hits[name+':'+error]<=3){
              const stack=String(new Error().stack).split('\n').slice(2,12)
                .map(row=>row.replace(/https?:[^)]*?:(\d+):(\d+)/,'$1:$2').trim()).join('  ');
              console.warn(name,stack);
            }
          }
          return result;
        };
      }
      cleanup=()=>{for(const f of restore)f();log('errors '+JSON.stringify(hits));};
    }
  });
  new MutationObserver(()=>{
    if(!armed||!['cover','film','end','error'].includes(show.mode))return;
    const g=show.film.stage.renderer.getContext();
    cleanup();
    info('ready');log('GL '+g.getError());
    status.dataset.result=show.mode;
    action.disabled=armed=false;
  }).observe(document.body,{attributes:true,attributeFilter:['data-mode']});
}
