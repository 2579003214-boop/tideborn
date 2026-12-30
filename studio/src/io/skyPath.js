// Only used by the studio to compare the accelerated sky with its exact
// brute-force equivalent. Negative indices set the probe stride. At zero
// the original sample positions are all visited.
import {timeline} from '../shots/timeline.js';

export function marchVariant(film,options,variant){
  const mat=film.sky.atlas.mat;
  const first=mat.fragmentShader;
  const skip=first.indexOf('    if(i>=nextProbe)');
  const resume=first.indexOf('    // Cover the entire stratum.');
  if(skip<0||resume<skip)throw Error('Cannot identify the cloud traversal.');
  const swap=(n,scale=+(options.get('density')||1))=>{
    let s=n===0?first.slice(0,skip)+first.slice(resume):
      first.replace('nextProbe=i+2;','nextProbe=i+'+Math.max(1,Math.min(15,Math.abs(n)|0))+';');
    if(scale!==1){
      if(!(scale>0&&scale<5))throw Error('Density ratio outside measurement range');
      s=s.replace(/int steps=uTelephoto[^;]+;/,'int steps=uTelephoto>.5?int(round(float(cap)*'+scale.toFixed(6)+')):cap;')
        .replace('i<156;i++','i<520;i++');
    }
    mat.fragmentShader=s;mat.needsUpdate=true;
  };
  swap(variant);
  return swap;
}
export function compareMarch(film,info,options){
  const variants=(options.get('compareMarch')||'-2,-4').split(',').map(Number);
  const times=(options.get('spots')||'1,6,9.216,14.71,17.232,72.77,79.1,81.2,84.63,86.75,89.293,91.413,93.548,95.299,97.901,99.745,103.319,104.835,106.721,107.114,111.71').split(',').map(Number);
  const swap=marchVariant(film,options,0);
  const {stage,sky}=film,r=stage.renderer,gl=r.getContext();
  const n=4*Math.max(...[sky.light,sky.cloudPatch].map(t=>t.width*t.height));
  const readout=new Float32Array(n);
  const truth=[new Float32Array(n),new Float32Array(n)];
  const err=variants.map(()=>[0,0,0,0]);
  function read(s,k,index){
    r.setRenderTarget(s);
    gl.readPixels(0,0,s.width,s.height,gl.RGBA,gl.FLOAT,readout);
    r.setRenderTarget(null);
    if(index<0){truth[k].set(readout);return;}
    const out=err[index],target=truth[k];
    for(let i=0;i<s.width*s.height*4;i++){
      let d=Math.abs(readout[i]-target[i]);
      if(d!==0){out[0]++;out[2]=Math.max(out[2],d);}
    }
    out[1]+=s.width*s.height;
    if(gl.getError())out[3]++;
  }
  const work=new MessageChannel();let p=0;
  info.style.cssText='position:absolute;inset:5%;white-space:pre;color:white;font:14px/20px Consolas,monospace;';
  work.port1.onmessage=()=>{
    const f=timeline(times[p++]);
    if(f.air){
      stage.set(f);
      for(let i=-1;i<variants.length;i++){
        swap(i<0?0:variants[i]);sky.update(f);
        read(sky.u.tWeather.value===sky.panorama.texture?sky.light:sky.diffuse,0,i);
        if(sky.dome.material.uniforms.uTelephoto.value)read(sky.cloudPatch,1,i);
      }
    }
    info.textContent='Sky '+p+'/'+times.length+'  variant / differing channels / pixels / max error / exceptions\n'+
      variants.map((v,i)=>[v,...err[i]].join('   ')).join('\n');
    if(p<times.length)work.port2.postMessage(0);
    else {work.port1.close();work.port2.close();document.body.dataset.ready='true';}
  };
  work.port2.postMessage(0);
}
