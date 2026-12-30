// Analytic pass for the workshop. The same public drawing path and
// timeline are used as in the player. A single reusable buffer is inspected
// on the fly. Only scalar statistics and tile averages survive each visit.
import {scalarVolume} from '../core/textures.js';
const square=x=>x*x;

// Change only the representation, keeping times, camera and data identical.
function repack(film,limit){
  const shader=(mesh,pack)=>{
    mesh.material.defines=pack?{PAIRED_X:1}:{};
    mesh.material.needsUpdate=true;
  };
  const crown=film.chalice;
  crown.deep.dispose();crown.shallow.dispose();
  crown.paired=Math.max(crown.source.u,crown.last.u)>limit;
  crown.deep=crown.field(crown.source);
  crown.shallow=crown.field(crown.last);
  shader(crown.mesh,crown.paired);
  const feather=film.featherWater,a=feather.field;
  a.texture.dispose();a.paired=a.x>limit;
  feather.u.tFountain.value=a.texture=scalarVolume(a.target,a.x,a.y,2*a.z,a.paired);
  shader(feather.mesh,a.paired);
}
const printed=(n,digits=2)=>Number.isFinite(n)?n.toFixed(digits):'–';
const quantile=(a,q)=>a.length?a.slice().sort((a,b)=>a-b)[Math.floor(q*(a.length-1))]:0;
const precision=[.5,.95,1];
const summary=a=>precision.map(q=>printed(quantile(a,q),1)).join('/');
const mean=a=>a.reduce((p,v)=>p+v,0)/Math.max(1,a.length);
function accumulator(gl,w,h){
  const pixels=new Uint8Array(4*w*h),bins=new Uint32Array(256);
  const cols=48,rows=21,total=cols*rows,counts=new Uint32Array(total);
  const column=Int32Array.from({length:w},(_,x)=>Math.floor(cols*x/w));
  const row=Int32Array.from({length:h},(_,y)=>cols*Math.floor(rows*y/h));
  for(let x=0;x<w;x++)for(let y=0;y<h;y++)counts[row[y]+column[x]]++;
  return ()=>{
    const zones=new Float32Array(total),n=w*h;
    bins.fill(0);
    let sum=0,sum2=0,min=255,max=0,flat=0,white=0,hot=0;
    const before=performance.now();
    gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
    const fence=performance.now()-before;
    let digest=0x811c9dc5;
    for(let y=0,k=0;y<h;y++){
      const off=row[y];
      for(let x=0;x<w;x++,k+=4){
        const r=pixels[k],g=pixels[k+1],b=pixels[k+2];
        const l=(54*r+183*g+19*b+128)>>8;
        digest=Math.imul(digest^(r|(g<<8)|(b<<16)),16777619);
        if(l<min)min=l;if(l>max)max=l;
        white+=l>=251;hot+=r>=254||g>=254||b>=254;
        flat+=l<=3;
        sum+=l;sum2+=l*l;
        bins[l]++;
        zones[off+column[x]]+=l;
      }
    }
    for(let i=0;i<total;i++)zones[i]/=counts[i];
    function q(lim){
      for(let n=0,i=0;i<256;i++)if((n+=bins[i])>=lim)return i;
      return 255;
    }
    return {mean:sum/n,dev:Math.sqrt(Math.max(0,sum2/n-square(sum/n))),
      white:100*white/n,hot:100*hot/n,flat:100*flat/n,
      p01:q(n*.01),p50:q(n*.5),p99:q(n*.99),
      min,max,digest:digest>>>0,zones,fence};
  };
}
function compare(a,b){
  const A=a.zones,B=b.zones;
  let energy=0,peak=0;
  for(let i=0;i<A.length;i++){
    const d=A[i]-B[i];
    energy+=d*d;
    peak=Math.max(peak,Math.abs(d));
  }
  return [Math.sqrt(energy/A.length),peak];
}
function passpoints(first,last,rate,options){
  const frames=[];
  const spot=options.get('spots');
  if(spot)return spot.split(',').map(Number);
  for(let i=0;i<=Math.round((last-first)*rate);i++)
    frames.push(Math.min(last,first+i/rate));
  if(frames[frames.length-1]<last-.0001)frames.push(last);
  return frames;
}
export function survey(film,frame,info,options){
  const stage=film.stage,r=stage.renderer,gl=r.getContext();
  const w=stage.size.x,h=stage.size.y;
  const check=accumulator(gl,w,h);
  const rate=Math.max(1,Math.min(240,+(options.get('survey')||12)));
  const from=+(options.get('t')||0),to=+(options.get('until')||116);
  const visit=passpoints(from,to,rate,options);
  if(!visit.length||visit.length>30000)throw Error('Invalid interval');
  const compareSeeks=options.get('seek')!=='0';
  const alternate=options.get('compare')?.split('~');
  const n=visit.length,record=[],controls=new Map(),errors=[],groups=new Map(),after=[];
  const t0=performance.now();
  let last=null,k=0,tick=0,programs=0,textures=0;
  const work=new MessageChannel();
  info.style.cssText='position:fixed;inset:0 auto auto 0;white-space:pre;background:#040e17e0;color:#d8e5ed;font:12px/15px Consolas,monospace;padding:8px';
  const stamp=()=>printed((performance.now()-t0)*.001,1)+' s';
  const describe=()=>[
    'Temporal survey '+w+'×'+h+'  q'+stage.quality+'  '+rate+' Hz    '+k+' / '+(n+after.length)+'    '+stamp(),
    'GL errors '+errors.length+'    programs '+programs+'    textures '+textures+'    '+(last?.shot||'')+'  t '+printed(last?.t,3)
  ];
  function add(t,index){
    const start=performance.now();
    const {f,stats}=frame(t);
    const submit=performance.now()-start;
    const a=check(),err=gl.getError();
    if(err)errors.push([t,err]);
    programs=Math.max(programs,r.info.programs.length);
    textures=Math.max(textures,r.info.memory.textures);
    const cell={i:index,t,shot:f.shot,submit,wall:submit+a.fence,tri:stats.triangles,calls:stats.calls,...a};
    const gap=last?compare(cell,last):[0,0];
    cell.change=gap[0];cell.peak=gap[1];
    const cut=cell.cut=!last||last.shot!==cell.shot;
    if(compareSeeks&&(alternate||cut||index===n-1||index%Math.max(1,Math.round(rate*2.621))===0)){
      controls.set(index,cell);
      after.push(index);
    }
    const row={...cell};
    delete row.zones;
    if(!groups.has(row.shot))groups.set(row.shot,[]);
    groups.get(row.shot).push(row);
    record.push(row);
    last=cell;
  }
  const revisit=[];
  function verify(index){
    if(alternate&&index===after[after.length-1]){
      for(const entry of alternate){
        const [key,val]=entry.split(':');
        if(key==='volumeEdge')repack(film,+val);
        if(val===undefined)options.delete(key);else options.set(key,val);
      }
    }
    const original=controls.get(index);
    frame(original.t);
    const a=check(),e=gl.getError();
    if(e)errors.push([original.t,e]);
    const [rms,peak]=compare(original,a);
    revisit.push({t:original.t,same:a.digest===original.digest,rms,peak});
  }
  function finish(){
    work.port1.close();work.port2.close();
    const result=describe();
    const diffs=revisit.filter(s=>!s.same);
    const sort=(a,key)=>a.slice().sort((l,r)=>r[key]-l[key]);
    result.push('seek checks '+revisit.length+'  pixels identical '+(revisit.length-diffs.length)+
      '  worst zone RMS '+printed(quantile(revisit.map(s=>s.rms),1),5)+'  max '+printed(quantile(revisit.map(s=>s.peak),1),5));
    if(diffs.length)result.push('seek misses '+sort(diffs,'rms').slice(0,8).map(x=>printed(x.t,3)+'/'+printed(x.rms,4)).join(' '));
    if(alternate)result.push('A/B '+options.get('compare')+'    typical zone RMS '+printed(quantile(revisit.map(s=>s.rms),.5),6)+'   p95 '+printed(quantile(revisit.map(s=>s.rms),.95),6));
    if(errors.length)result.push('errors '+JSON.stringify(errors.slice(0,10)));
    const visible=record.filter(a=>a.t>.661&&a.t<115.1),motion=visible.filter(x=>!x.cut);
    for(const x of motion){
      const j=x.i;
      const near=record.slice(Math.max(0,j-5),j+6).filter(y=>!y.cut&&y.shot===x.shot&&y!==x);
      x.outlier=near.length>2?x.change/(1.67+quantile(near.map(y=>y.change),.5)):0;
      x.pulse=j>0&&j<n-1&&!record[j+1].cut?Math.abs(2*x.mean-record[j-1].mean-record[j+1].mean):0;
    }
    for(const [a,key] of [[motion,'change'],[motion,'outlier'],[motion,'pulse'],[visible,'white'],[visible,'flat']])
      result.push(key.padEnd(9)+' '+sort(a,key).slice(0,9).map(x=>printed(x.t,3)+'/'+printed(x[key],2)).join('  '));
    result.push('shot          N    mean Y min/avg/max  white% peak  dark% peak   change p50/95/max  submit ms         total ms incl readback');
    const range=a=>[Math.min(...a),mean(a),Math.max(...a)].map(x=>printed(x,1)).join('/');
    for(const [key,items] of groups){
      const usable=items.slice(Math.min(2,items.length-1));
      result.push(key.padEnd(13)+String(items.length).padStart(5)+'   '+range(items.map(x=>x.mean)).padEnd(19)+
        printed(Math.max(...items.map(x=>x.white))).padStart(7)+'      '+printed(Math.max(...items.map(x=>x.flat))).padStart(7)+'      '+
        summary(items.filter(x=>!x.cut).map(x=>x.change)).padEnd(19)+summary(usable.map(x=>x.submit)).padEnd(18)+summary(usable.map(x=>x.wall)));
    }
    if(options.has('trace'))for(const x of record)
      result.push([x.t,x.mean,x.dev,x.white,x.change,x.peak,x.submit,x.wall].map(q=>printed(q,4)).join(' '));
    info.textContent=result.join('\n');
    document.body.dataset.ready='true';document.body.dataset.survey='done';
  }
  work.port1.onmessage=()=>{
    if(k<n)add(visit[k],k);
    else if(k<n+after.length)verify(after[after.length-1-(k-n)]);
    else return finish();
    k++;
    if(k===1||performance.now()-tick>667){
      info.textContent=describe().join('\n');tick=performance.now();
      document.body.dataset.survey='active';
    }
    work.port2.postMessage(0);
  };
  work.port2.postMessage(0);
}
