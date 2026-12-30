// Isolate wall and GPU timings by subsystem. Development only. Resolve
// asynchronous queries on later message turns without blocking production.
import {marchVariant} from './skyPath.js';
import {timeline} from '../shots/timeline.js';
const middle=a=>a.length?a.slice().sort((l,r)=>l-r)[a.length>>1]:0;
const q95=a=>a.length?a.slice().sort((l,r)=>l-r)[Math.floor(.95*(a.length-1))]:0;
export function cost(film,frame,info,options){
  const gl=film.stage.renderer.getContext(),ext=gl.getExtension('EXT_disjoint_timer_query_webgl2');
  const pixel=new Uint8Array(4);
  const shots=(options.get('cost')||'15.6,81.727,96.127').split(',').map(Number);
  const n=Math.min(90,Math.max(9,+(options.get('n')||21)));
  const dt=+(options.get('dt')||1/64);
  const batch=Math.max(1,Math.min(6,+(options.get('batch')||3)));
  const work=new MessageChannel(),reports=[],pending=[],errors=[];
  const watch=new Set((options.get('parts')||'sky.update,coast.update,ocean.update,featherWater.update,caustic.update,shadow.update,spindrift.cast,probe.update,mirror.update,stage.draw,spindrift.integrate,post.run').split(','));
  const strip=(options.get('omit')||'').split(',');
  if(options.has('duel')){
    const draw=film.chalice.update.bind(film.chalice);
    film.chalice.update=f=>{
      if(f.crown)f.crown.seal=(at%2)===0;
      return draw(f);
    };
  }
  if(!ext)throw Error('GPU timer unavailable');
  const time=performance.now();
  let at=0,index=-1,data=null,live=false,levels=0;
  const march=options.get('duelSky')?.split(',').map(pair=>pair.split('/').map(Number));
  const change=march&&marchVariant(film,options,0);
  let label='';
  for(const item of watch){
    const parts=item.split('.'),key=parts.pop();
    const parent=parts.reduce((o,p)=>o[p],film),fn=parent[key].bind(parent);
    parent[key]=(...args)=>{
      if(strip.includes(item))return;
      if(!live||levels)return fn(...args);
      const row=data.items[item+label]??={gpu:[],cpu:[]};
      const id=gl.createQuery();
      gl.beginQuery(ext.TIME_ELAPSED_EXT,id);
      const begin=performance.now();
      levels++;
      try{return fn(...args);}
      finally{
        levels--;
        row.cpu.push(performance.now()-begin);
        gl.endQuery(ext.TIME_ELAPSED_EXT);
        pending.push({row,id});
      }
    };
  }
  const p=v=>v.toFixed(2);
  const clear=()=>{
    const bad=gl.getParameter(ext.GPU_DISJOINT_EXT);
    if(bad)errors.push('interrupted GPU timer');
    while(pending.length&&(bad||gl.getQueryParameter(pending[0].id,gl.QUERY_RESULT_AVAILABLE))){
      const {id,row}=pending.shift();
      if(!bad)row.gpu.push(1e-6*gl.getQueryParameter(id,gl.QUERY_RESULT));
      gl.deleteQuery(id);
    }
  };
  const report=()=>{
    const s=film.stage;
    const view=['Pass cost   '+s.size.toArray().join('×')+' q'+s.quality+'   '+p(.001*(performance.now()-time))+' s    pending '+pending.length+'   errors '+JSON.stringify(errors)];
    for(const e of reports){
      view.push(e.t+' s   '+e.name+'    '+e.n+' samples');
      const a=Object.entries(e.items).map(([name,r])=>({name,cpu:middle(r.cpu),gpu:middle(r.gpu),p:q95(r.gpu)})).sort((a,b)=>b.gpu-a.gpu);
      view.push(a.filter(row=>row.gpu>.03||row.cpu>.18).map(row=>row.name+'='+p(row.gpu)+'/'+p(row.p)+'/'+p(row.cpu)).join('   '));
    }
    info.textContent=view.join('\n');
  };
  function tick(){
    clear();
    if(at>=shots.length){
      report();
      for(const {id} of pending)gl.deleteQuery(id);
      work.port1.close();work.port2.close();
      document.body.dataset.ready='true';document.body.dataset.cost='done';
      return;
    }
    if(index<0){
      live=false;
      const t=shots[at],name=frame(t).f.shot;
      for(let k=0;k<3;k++)frame(t-.03+k*.015);
      if(change)for(const v of march){change(...v);frame(t);}
      data={t,name,items:{},n:0};reports.push(data);
      index=0;
    }else{
      live=true;
      for(let i=0;i<batch&&index<n;i++){
        const t=shots[at]+(index-(n-1)/2)*dt;
        if(change){
          for(let j=0;j<march.length;j++){
            const v=march[(j+index)%march.length];
            change(...v);label=' '+v.join('/');
            const f=timeline(t);film.stage.set(f);film.sky.update(f);
          }
          film.stage.renderer.setRenderTarget(null);
        }else frame(t);
        index++;data.n++;
      }
      if(index>=n){index=-1;at++;}
    }
    gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
    const err=gl.getError();if(err)errors.push(err);
    report();
    work.port2.postMessage(0);
  }
  work.port1.onmessage=tick;
  work.port2.postMessage(0);
}
