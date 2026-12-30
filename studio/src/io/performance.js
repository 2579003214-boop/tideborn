// Development-only live playback probe. The one-pixel fence includes GPU
// completion in the number. The separate display interval also includes
// throttling, compositing and the browser's refresh policy.
export function profile(film,frame,info,t,params){
  const {stage:s}=film,gl=s.renderer.getContext();
  const total=+(params.get('meter')||36);
  const speed=+(params.get('speed')||.38);
  const interval=[],submit=[],finish=[],elapsed=[];
  const small=new Uint8Array(4);
  const active=document.visibilityState;
  let stamp=0,first=0,last=0,next=0,i=0,late=0;
  const warm=+(params.get('warm')||3);
  const fence=()=>gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,small);
  const s1=v=>v.toFixed(2);
  function stats(array){
    if(!array.length)return '—';
    const sorted=array.slice().sort((a,b)=>a-b);
    const q=a=>s1(sorted[Math.floor((sorted.length-1)*a)]);
    return [q(.1),q(.5),q(.95),q(1.)].join(' / ');
  }
  const clear=()=>{interval.length=submit.length=finish.length=elapsed.length=0;};
  const run=now=>{
    const ts=performance.now();
    if(!first)first=ts;
    const at=t+Math.min(2.7,i/60)*speed;
    const {f,stats:report}=frame(at);
    const issued=performance.now();
    fence();
    const end=performance.now();
    if(i>warm){
      interval.push(now-stamp);submit.push(issued-ts);finish.push(end-issued);elapsed.push(end-ts);
      if(ts-last>50)late++;
    }
    const er=gl.getError();
    const line=[f.shot+'  '+at.toFixed(3)+' s   '+s.size.x+' × '+s.size.y+'  q'+s.quality+
      '   '+active+' → '+document.visibilityState+'    '+i+'/'+total,
      report.calls+' calls   '+report.triangles.toLocaleString()+' △    GL '+er+
      '    '+s.renderer.info.programs.length+' programs    '+s.renderer.info.memory.textures+' textures',
      'ms                P10 / median / P95 / max',
      'frame interval    '+stats(interval),
      'submission        '+stats(submit),
      'last pixel        '+stats(finish),
      'wall time         '+stats(elapsed),
      'live '+s1(end-first)+' ms   stalls '+late+'    cpu '+s1(issued-ts)+'   wait '+s1(end-issued)];
    info.textContent=line.join('\n');
    document.body.dataset.ready='true';
    stamp=now;last=ts;
    if(i++<total)next=requestAnimationFrame(run);
    else document.body.dataset.meter='done';
  };
  info.style.background='#030a0ed9';info.style.color='#d0ddeb';info.style.padding='12px';
  run(performance.now());
}
