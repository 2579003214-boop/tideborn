// Bounded workload measurement for the local workshop. Every sample is a
// fresh time on the actual timeline. A one-pixel read is only a completion
// barrier. Nothing from this benchmark is part of the single-file release.
const scenes=[
  ['moon',3.13,4.02],['bead',8.52,9.56],['crown',14.87,15.9],
  ['tip',18.218,18.348],['torus',18.531,18.939],['jellies',23.22,24.21],
  ['shoal',29.14,30.17],['reef',34.617,35.516],['iris',41.864,42.719],
  ['atlas',47.318,48.131],['tail',55.81,56.842],['near',64.216,65.118],
  ['ceiling',69.473,70.371],['rush',75.794,76.772],['break',79.575,80.377],
  ['plume',81.443,82.336],['flukes',83.255,83.826],['lift',84.101,85.301],
  ['ring',89.49,90.412],['release',94.248,95.619],['flock',96.231,97.435],
  ['bird',103.032,103.937],['quill',104.292,104.922],
  ['meniscus',105.547,105.864],['last',106.117,106.751],['pool',107.314,108.111],['ink',111.842,112.836]
];
const stats=a=>{
  if(!a.length)return 'n/a';
  const sorted=a.slice().sort((x,y)=>x-y);
  return [.5,.95,1].map(p=>sorted[Math.floor(p*(sorted.length-1))].toFixed(1)).join('/');
};
const fmt=x=>x.toFixed(1);
export function bench(film,frame,info,options){
  const stage=film.stage,r=stage.renderer,gl=r.getContext(),pixel=new Uint8Array(4);
  const sets=(options.get('only')||'').split(',').filter(Boolean);
  const marks=scenes.filter(([name])=>!sets.length||sets.includes(name));
  if(!marks.length)throw Error('No matching shot in bench');
  const total=Math.max(6,Math.min(180,+(options.get('bench')||22)));
  const batch=Math.max(1,Math.min(8,+(options.get('batch')||3)));
  const warm=Math.max(1,Math.min(8,+(options.get('warm')||3)));
  const passes=options.has('sizes')?options.get('sizes').split(',').map(s=>s.split('x').map(Number)):[[stage.size.x,stage.quality]];
  const timer=gl.getExtension('EXT_disjoint_timer_query_webgl2');
  const queries=[],schedule=[],rows=[],errors=[];
  const work=new MessageChannel();
  const complete=()=>gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
  const t0=performance.now();
  let i=0,count=0,nextReport=0,name='',start=0;
  info.style.cssText='position:fixed;inset:0 auto auto 0;background:#010504d9;color:#f8e7c8;white-space:pre;font:12px/16px Consolas,monospace;padding:8px';
  for(const [width,q] of passes){
    schedule.push(()=>{
      if(q!==stage.quality||width!==stage.size.x)film.resize(width,q);
    });
    for(const [shot,a,b] of marks){
      const row={shot,width,q,issue:[],gpu:[],total:[],tri:0,calls:0,batches:[],n:0};
      rows.push(row);
      schedule.push(()=>{
        name=shot;start=performance.now();
        for(let k=0;k<warm;k++)frame(a+(k-warm)*.001);
        complete();
        row.setup=performance.now()-start;
      });
      for(let from=0;from<total;from+=batch){
        const to=Math.min(total,from+batch);
        schedule.push(()=>{
          const tick=performance.now();
          for(let j=from;j<to;j++){
            const t=a+(b-a)*j/(total-1);
            if(timer){
              const id=gl.createQuery();
              gl.beginQuery(timer.TIME_ELAPSED_EXT,id);
              queries.push({id,row});
            }
            const before=performance.now(),{stats}=frame(t);
            row.issue.push(performance.now()-before);
            row.tri+=stats.triangles;row.calls+=stats.calls;row.n++;
            if(timer)gl.endQuery(timer.TIME_ELAPSED_EXT);
          }
          complete();
          const ms=performance.now()-tick;
          row.total.push(ms/(to-from));
          row.batches.push(ms);
          count+=to-from;
        });
      }
    }
  }
  const report=()=>{
    const data=['workload '+count+' / '+(total*rows.length)+'    '+fmt((performance.now()-t0)/1000)+' s    '+name+
      '     batch '+batch+'     pending '+queries.length+'     errors '+errors.length+'     GL timer '+!!timer,
      'shot       width q      prep   GPU ms          submit ms        wall ms / frame   tri / calls   batch throughput'];
    if(errors.length)data.push(errors.slice(0,3).join('  '));
    for(const row of rows){
      if(!row.n)continue;
      const tt=row.batches.reduce((s,t)=>s+t,0);
      data.push(row.shot.padEnd(11)+String(row.width).padEnd(5)+String(row.q).padEnd(6)+fmt(row.setup).padStart(6)+'   '+
        stats(row.gpu).padEnd(16)+stats(row.issue).padEnd(17)+stats(row.total).padEnd(18)+fmt(row.tri/row.n/1e6)+'M/'+Math.round(row.calls/row.n)+'      '+fmt(1000*row.n/tt));
    }
    info.textContent=data.join('\n');
  };
  const completeQueries=()=>{
    if(!timer)return;
    const bad=gl.getParameter(timer.GPU_DISJOINT_EXT);
    if(bad)errors.push('timer interrupted');
    while(queries.length&&(bad||gl.getQueryParameter(queries[0].id,gl.QUERY_RESULT_AVAILABLE))){
      const {id,row}=queries.shift();
      if(!bad)row.gpu.push(gl.getQueryParameter(id,gl.QUERY_RESULT)*.000001);
      gl.deleteQuery(id);
    }
  };
  const finish=()=>{
    work.port1.close();work.port2.close();
    completeQueries();report();
    for(const {id} of queries)gl.deleteQuery(id);
    document.body.dataset.bench='done';
    document.body.dataset.ready='true';
  };
  work.port1.onmessage=()=>{
    if(i>=schedule.length)return finish();
    completeQueries();
    schedule[i++]();
    const er=gl.getError();
    if(er)errors.push(name+' GL '+er);
    const now=performance.now();
    if(now>nextReport){nextReport=now+537;report();}
    if(gl.isContextLost())return finish();
    work.port2.postMessage(0);
  };
  document.body.dataset.bench='working';report();
  work.port2.postMessage(0);
}
