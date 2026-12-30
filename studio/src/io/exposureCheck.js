// Local quality test. Accumulate only scalar light measurements on a
// stratified lattice. Never retain a frame or export an image. The
// reference integrates centred, instantaneous scene luminances in linear
// light before defocus, halation, tone matching or the grain emulsion.
import {timeline} from '../shots/timeline.js';
const defaultTimes=[28.263,29.215,29.929,30.401,30.718,31.4,61.636,62.286,63.137,
  63.74,64.998,65.733,93.416,94.298,94.926,95.343,95.586,95.701,96.121,97.121,98.261];
const show=x=>x.toFixed(4);
export function exposureCheck(film,frame,info,options){
  const {stage,post}=film,r=stage.renderer,gl=r.getContext();
  const w=stage.size.x,h=stage.size.y;
  const times=options.has('spots')?options.get('spots').split(',').map(Number):defaultTimes;
  const scales=options.has('rates')?options.get('rates').split(',').map(Number):[0,.63,.8,1,1.21,1.57];
  const duration=+(options.get('duration')||1/102);
  const n=Math.floor(Math.max(5,Math.min(25,+(options.get('apertureCheck')||9))));
  const rows=[],work=new MessageChannel(),start=performance.now();
  const sample=new Float32Array(w*h*4),sites=[];
  for(let y=2;y<h-2;y+=4)for(let x=2;x<w-2;x+=4){
    const u=((x*1619+y*3137)>>>2)%5-2,v=((y*1723+7547*x)>>>4)%5-2;
    sites.push((y+v)*w+x+u);
  }
  const size=sites.length;
  const ref=new Float32Array(size),centre=new Float32Array(size),now=new Float32Array(size);
  const mask=new Uint8Array(size);
  const stats={},messages=[];
  let cursor=0,errors=0;
  function points(t,strength,a,weight=1){
    options.set('shutter',String(strength));
    frame(t);
    r.setRenderTarget(post.full);
    gl.readPixels(0,0,w,h,gl.RGBA,gl.FLOAT,sample);
    r.setRenderTarget(null);
    const err=gl.getError();
    if(err){
      if(errors<4)messages.push('GL '+err+' at '+t);
      errors++;
    }
    for(let i=0;i<size;i++){
      const k=sites[i]*4;
      const y=.2126*sample[k]+.7152*sample[k+1]+.0722*sample[k+2];
      a[i]+=weight*y;
    }
  }
  function measure(t){
    const original=timeline(t);
    if(!original.shutter||!scales.length||scales[0]!==0)throw Error('invalid comparison');
    ref.fill(0);centre.fill(0);mask.fill(1);
    for(let i=0;i<n;i++)points(t+((i+.5)/n-.5)*duration,0,ref,1/n);
    const name=original.shot;
    const result=stats[name]??=scales.map(()=>[0,0,0,0,0,0]);
    const line=[];
    for(let j=0;j<scales.length;j++){
      now.fill(0);
      points(t,scales[j],now);
      if(j===0)centre.set(now);
      if(j===1&&film.shutter.active){
        r.setRenderTarget(film.shutter.motion);
        gl.readPixels(0,0,w,h,gl.RGBA,gl.FLOAT,sample);
        r.setRenderTarget(null);
        for(let i=0;i<size;i++)mask[i]=sample[sites[i]*4+2]>.318;
      }
      if(j===0)continue;
      for(let which=j===1?0:j;which<=j;which++){
        let error=0,all=0,count=0,external=0,mean=0;
        const input=which===0?centre:now;
        for(let i=0;i<size;i++){
          const y=input[i],target=ref[i];
          const e=Math.log1p(8*y)-Math.log1p(8*target);
          if(mask[i]){error+=e*e;mean+=e;count++;}
          else external+=e*e;
          all+=e*e;
        }
        const a=result[which];
        a[0]+=error;a[1]+=all;a[2]+=count;a[3]+=size;a[4]+=external;a[5]+=mean;
        line.push(show(Math.sqrt(error/Math.max(1,count))));
      }
    }
    rows.push(t+' '+name+' '+line.join(' '));
  }
  info.style.cssText='position:fixed;inset:0 auto auto 0;white-space:pre;background:#040e17e0;color:#d8e5ed;font:12px/15px Consolas,monospace;padding:8px';
  const report=()=>{
    const result=['Test '+cursor+'/'+times.length+'   errors '+errors+'   '+n+' samples over '+show(1000*duration)+' ms   '+size+' photometers   '+show((performance.now()-start)*.001)+' s',...messages,
      'rate        '+scales.join('     ')];
    for(const [name,s] of Object.entries(stats)){
      result.push(name+'      '+show(100*s[0][2]/s[0][3])+'% active  relative % of baseline RMSE');
      for(const [key,fn] of Object.entries({
        motion:a=>Math.sqrt(a[0]/a[2]),outside:a=>Math.sqrt(a[4]/(a[3]-a[2])),all:a=>Math.sqrt(a[1]/a[3])
      }))result.push(key.padEnd(10)+s.map(a=>(100*fn(a)/fn(s[0])).toFixed(2)).join(' '));
      result.push('bias ×1k  '+s.map(a=>(1000*a[5]/a[2]).toFixed(2)).join(' '));
    }
    if(options.has('trace'))result.push(...rows);
    info.textContent=result.join('\n');
  };
  work.port1.onmessage=()=>{
    measure(times[cursor++]);report();
    if(cursor<times.length)work.port2.postMessage(0);
    else{
      work.port1.close();work.port2.close();document.body.dataset.ready='true';document.body.dataset.photometry='done';
    }
  };
  report();document.body.dataset.photometry='active';work.port2.postMessage(0);
}
