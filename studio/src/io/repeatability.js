// Independent pass signatures for a single seek, interrupted by individual
// takes. Pixel data is reused immediately and never leaves the GPU test.
export async function repeatability(film,frame,info,options){
  const {stage,post,sky,mirror,ocean}=film,r=stage.renderer,gl=r.getContext();
  const t=+options.get('repeat');
  const times=(options.get('spots')||'0,6.54,40.7,29.5,65.108,84.52,94.81,107.54,111.6,116').split(',').map(Number);
  const stages=[['print',null],['lens',post.full],['scene',stage.img],['fog',post.beamFilter],
    ['reflection',mirror.target],['clouds',sky.panorama],['fft',ocean.spectrum.src],['glow',post.high[0]]];
  const detail=options.has('difference');
  if(detail)stages.push(['net',film.caustic.screen]);
  const maxSize=4*Math.max(...stages.map(([,s])=>s?s.width*s.height:stage.size.x*stage.size.y));
  const work=new Float32Array(maxSize),words=new Uint32Array(work.buffer);
  const bytes=new Uint8Array(maxSize);
  // Keep only one transient colour reference, never an image sequence.
  const reference=detail?new Uint8Array(4*stage.size.x*stage.size.y):null;
  function distance(){
    let largest=0,delta=0,count=0,steps=0,x0=stage.size.x,y0=stage.size.y,x1=0,y1=0;
    for(let i=0;i<reference.length;i+=4){
      let peak=0;
      for(let j=0;j<3;j++){
        const d=bytes[i+j]-reference[i+j];
        delta+=d*d;peak=Math.max(peak,Math.abs(d));
      }
      if(peak>0)count++;
      if(peak>1){
        const x=(i>>2)%stage.size.x,y=stage.size.y-1-Math.floor((i>>2)/stage.size.x);
        x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);
        steps++;
      }
      largest=Math.max(peak,largest);
    }
    return 'RGB rms '+Math.sqrt(delta*4/(3*reference.length)).toFixed(6)+' peak '+largest+
      ' changed '+count+' >1 '+steps+(steps?' at '+[x0,y0,x1,y1].join(','):'');
  }
  function read(s,face=0){
    const w=s?s.width:stage.size.x,h=s?s.height:stage.size.y;
    if(s)r.setRenderTarget(s,face);
    gl.readPixels(0,0,w,h,gl.RGBA,s?gl.FLOAT:gl.UNSIGNED_BYTE,s?work:bytes);
    if(s)r.setRenderTarget(null);
    const source=s?words:bytes;
    let digest=0x811c9dc5,sum=0,count=0;
    const lines=new Uint32Array(h),columns=new Uint32Array(w);
    for(let y=0,k=0;y<h;y++)for(let x=0;x<w;x++,k+=4){
      const code=source[k]+Math.imul(source[k+1],733)+Math.imul(source[k+2],39619);
      digest=Math.imul(digest^code,16777619);lines[y]+=code;columns[x]+=code;
      if(s&&(!Number.isFinite(work[k]+work[k+1]+work[k+2])))count++;
      sum+=s?work[k]+work[k+1]+work[k+2]:bytes[k]+bytes[k+1]+bytes[k+2];
    }
    return {digest: (digest>>>0).toString(16),lines,columns,sum,count};
  }
  // The final lens overwrites both of the incident targets. Check the
  // two fields while their values still describe the refracted pupil.
  const incident=options.has('pupil');
  let sample=false,enter=[];
  if(incident){
    const expose=film.expose.bind(film);
    film.expose=(f,sub)=>{
      const stats=expose(f,sub);
      if(sample&&sub){
        enter=[stage.img,post.full,post.defocus].map(target=>read(target));
      }
      return stats;
    };
  }
  const globe=options.has('globe');
  if(globe)for(let face=0;face<6;face++)stages.push(['world'+face,film.probe.cube,face]);
  const labels=stages.map(([label])=>label).concat('incident','incidentLens','incidentBlur');
  function parameters(){
    const values={};
    for(const [k,u] of Object.entries(film.chalice.u)){
      const x=u.value;
      if(x?.isTexture){
        if(k==='tAxis'||k==='tCorrugation'){
          let check=0;
          for(const v of new Uint32Array(x.image.data.buffer))check=Math.imul(check^v,733);
          values[k]=check;
        }
      }else if(typeof x==='number')values[k]=Math.fround(x);
      else if(x?.toArray)values[k]=JSON.stringify(x.toArray().map(Math.fround));
    }
    return values;
  }
  let first;
  const result=['T '+t+'    '+stage.size.toArray().join('×')+'    signature differences by interrupt   (columns × rows, sum)'];
  const report=()=>{info.textContent=result.join('\n');};
  info.style.cssText='position:fixed;inset:0 auto auto 0;white-space:pre;background:#040e17e0;color:#d8e5ed;font:12px/15px Consolas,monospace;padding:8px';
  let base=null;
  for(const moment of [null,t,...times]){
    if(moment!==null)frame(moment);
    sample=true;
    frame(t);
    sample=false;
    const counts=stages.map(([,rt,face])=>read(rt,face)).concat(enter);
    const params=parameters();
    const err=gl.getError();
    if(!base){
      base=counts;
      first=params;
      if(reference)reference.set(bytes.subarray(0,reference.length));
      result.push('initial  '+counts.map((x,i)=>labels[i]+'='+x.digest+' ('+x.count+' NaN)').join('  '));
    }else{
      const notes=[];
      for(const k in params)if(first[k]!==params[k])notes.push('param '+k);
      if(reference&&base[0].digest!==counts[0].digest)notes.push(distance());
      counts.forEach((q,i)=>{
        const old=base[i];
        if(old.digest===q.digest)return;
        const changes=k=>q[k].reduce((a,u,j)=>a+(old[k][j]!==u),0);
        notes.push(labels[i]+' '+changes('columns')+'×'+changes('lines')+' Δ'+(q.sum-old.sum).toExponential(2));
      });
      result.push('after '+String(moment).padEnd(7)+'  '+(notes.join('  ')||'identical')+'   GL '+err);
    }
    report();
    await new Promise(resolve=>setTimeout(resolve,0));
  }
  document.body.dataset.ready='true';
}
