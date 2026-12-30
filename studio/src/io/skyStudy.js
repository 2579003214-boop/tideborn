// Studio-only integration experiments. One scalar luminance and one
// transmittance are sampled at each sparse probe. No frame is saved.
import {Pass} from '../core/gpu.js';
import {timeline} from '../shots/timeline.js';
import {V4} from '../core/motion.js';
import canopy from '../sky/canopy.glsl';
const alternatives=`
float quadrature(vec2 xy){
  float mode=uStudy.x;
  if(mode<-.5)return uStudy.z;
  if(mode<.5)return blue(xy);
  if(mode<1.5)return fract(52.9829189*fract(dot(xy,vec2(.06711056,.00583715))));
  if(mode<2.5)return fract(dot(floor(xy),vec2(.33669,.1173))+.055*(blue(xy)-.5));
  return fract(dot(floor(xy),vec2(.38231,-.23819))+.011*blue(xy));
}`;
const candidates=`
vec4 fineClouds(vec2 p){
  float mode=uStudy.y;
  if(mode<-.5)return textureLod(tTelephoto,p,.0);
  if(mode<.5){
    vec2 q=1./vec2(textureSize(tTelephoto,0));
    vec2 d=vec2(q.x,0.),e=vec2(0.,q.y);
    vec4 a=textureLod(tTelephoto,p+.914*d,0.)+textureLod(tTelephoto,p-.914*d,0.)
      +textureLod(tTelephoto,p+.914*e,0.)+textureLod(tTelephoto,p-.914*e,0.);
    vec4 b=textureLod(tTelephoto,p+1.19*(d-e),0.)+textureLod(tTelephoto,p-1.19*(d-e),0.)
      +textureLod(tTelephoto,p+1.19*(d+e),0.)+textureLod(tTelephoto,p-1.19*(d+e),0.);
    return textureLod(tTelephoto,p,0.)*.266+a*.1245+b*.059;
  }
  if(mode<1.5)return baseEstimate(p);
  vec2 px=1./vec2(textureSize(tTelephoto,0));
  vec2 x=vec2(px.x,0.),y=vec2(0.,px.y);
  float jump=mode<1.5?1.2:mode<2.5?1.297:mode<3.5?1.372:mode<4.5?1.436:1.228;
  float mid=mode<1.5?.375:mode<2.5?.316:mode<3.5?.269:mode<4.5?.208:.358;
  float side=(1.-mid)*.5;
  vec4 C=textureLod(tTelephoto,p,.0);
  vec4 a=textureLod(tTelephoto,p+jump*x,.0)+textureLod(tTelephoto,p-jump*x,.0)
    +textureLod(tTelephoto,p+jump*y,.0)+textureLod(tTelephoto,p-jump*y,.0);
  vec4 b=textureLod(tTelephoto,p+jump*(x+y),.0)+textureLod(tTelephoto,p-jump*(x+y),.0)
    +textureLod(tTelephoto,p+jump*(x-y),.0)+textureLod(tTelephoto,p-jump*(x-y),.0);
  vec4 k=C*(mid*mid)+a*(mid*side)+b*(side*side);
  if(mode>4.5){
    vec4 l=textureLod(tTelephoto,p+2.49*x,.0)+textureLod(tTelephoto,p-2.49*x,.0)
      +textureLod(tTelephoto,p+2.49*y,.0)+textureLod(tTelephoto,p-2.49*y,.0);
    k=mix(k,l*.25,.121);
  }
  return k;
}`;
export function cloudTrial(film,options){
  const {stage,sky}=film;
  const study={value:V4(0,0,0,1)};
  const m=sky.atlas.mat;
  m.uniforms.uStudy=study;
  m.fragmentShader=m.fragmentShader.replace('vec3 humidCoordinate','uniform vec4 uStudy;\n'+alternatives+'\nvec3 humidCoordinate')
    .replace('float phase=blue(gl_FragCoord.xy);','float phase=quadrature(gl_FragCoord.xy);')
    .replace(/int steps=uTelephoto[^;]+;/,s=>s+'\n  if(uTelephoto>.5&&uStudy.w>.0)steps=int(round(float(cap)*uStudy.w));')
    .replace('i<156;i++','i<640;i++');
  const h=sky.dome.material;
  const insert=src=>src.replace('vec4 fineClouds(vec2 p)','uniform vec4 uStudy;\nvec4 baseEstimate(vec2 p)')
    .replace('void main(){',candidates+'\nvoid main(){');
  h.fragmentShader=h.fragmentShader.replace(canopy,insert(canopy));
  h.uniforms.uStudy=study;
  const [mode=0,filter=0,depth=1]=(options.get('cloudTest')||'0,0,1').split(',').map(Number);
  study.value.set(mode,filter,0,depth);
  const shader=insert(canopy).split('void main(){')[0]+'void main(){color=fineClouds(vUv);}';
  const probe=new Pass('Sky benchmark',shader,h.uniforms);
  return {study,probe};
}
const csv=s=>s.split(',').map(Number);
export function skyStudy(film,options,info,trial){
  const {stage,sky}=film,{study,probe}=trial;
  const r=stage.renderer,gl=r.getContext(),w=stage.size.x,h=stage.size.y;
  const tests=csv(options.get('spots')||'84.17,85.47,87.39,88.924,91.413,92.74,95.11,97.19,105.61');
  const modes=csv(options.get('modes')||'0,1,2,7');
  const kernels=csv(options.get('filters')||'0,1,2,3,4,5');
  const shifts=csv(options.get('shifts')||'1,1.2,1.3,1.4,0'); // zero uses final shot setting
  const n=Math.min(64,Math.max(3,+(options.get('skyStudy')||7)));
  const area=w*h;
  const field=new Float32Array(area*4);
  const spacing=Math.max(1,Math.round(area/93000)|1);
  const kmax=Math.ceil(area/spacing);
  const light=new Float64Array(kmax),trans=new Float64Array(kmax);
  const out=new Map(),work=new MessageChannel();
  const start=performance.now();
  let t=0,calls=0,errors=0;
  const sample=(first=false)=>{
    probe.run(r,stage.img);
    gl.readPixels(0,0,w,h,gl.RGBA,gl.FLOAT,field);
    if(gl.getError())errors++;
    if(first){
      for(let i=0,k=0;i<area;i+=spacing,k++){
        const at=i*4;
        light[k]+=field[at]*.2126+field[at+1]*.7152+field[at+2]*.0722;
        trans[k]+=field[at+3];
      }
    }
  };
  const volume=()=>{
    sky.exterior.uTelephoto.value=1;sky.atlas.run(r,sky.cloudPatch);sky.exterior.uTelephoto.value=0;
    calls++;
  };
  const evaluate=(key)=>{
    const acc=out.get(key)||Array(10).fill(0);
    out.set(key,acc);
    const {x,y}=stage.size;
    for(let i=0,k=0;i<area;i+=spacing,k++){
      const p=i*4;
      const alpha=trans[k]/n,reference=light[k]/n;
      if(alpha>.999&&reference<.00051)continue;
      const lc=field[p]*.2126+field[p+1]*.7152+field[p+2]*.0722;
      const error=lc-reference,d=field[p+3]-alpha;
      const l=Math.log1p(lc*8)-Math.log1p(reference*8);
      acc[0]+=l*l;acc[1]+=d*d;acc[2]+=error;acc[3]+=d;acc[4]++;
      if(alpha>.12&&alpha<.86){acc[5]+=l*l;acc[6]+=d*d;acc[7]++;}
      acc[8]+=Math.abs(error);acc[9]=Math.max(acc[9],Math.abs(l));
    }
  };
  const show=()=>{
    const fmt=x=>x.toFixed(3);
    const lines=['Sky '+t+'/'+tests.length+'  GL '+errors+'   '+calls+' volume integrals   '+kmax+' probes   reference '+n+
      '    '+fmt((performance.now()-start)/1000)+' s','phase/kernel/step ratio · log RMS / transmission RMS / mean light / mean T / edge log / edge T / abs light / max log (×1000)'];
    const rows=[];
    for(const [name,a] of out){
      const values=[Math.sqrt(a[0]/a[4]),Math.sqrt(a[1]/a[4]),a[2]/a[4],a[3]/a[4],
        Math.sqrt(a[5]/a[7]),Math.sqrt(a[6]/a[7]),a[8]/a[4],a[9]];
      rows.push({name,values,score:values[0]+values[1]});
    }
    rows.sort((a,b)=>a.score-b.score);
    for(const row of rows)lines.push(row.name.padEnd(12)+row.values.map(x=>fmt(1000*x).padStart(8)).join(' '));
    info.textContent=lines.join('\n');
  };
  info.style.cssText='position:fixed;inset:0 auto auto 0;white-space:pre;background:#040e17e0;color:#d8e5ed;font:12px/15px Consolas,monospace;padding:8px';
  work.port1.onmessage=()=>{
    const f=timeline(tests[t++]);
    stage.set(f);sky.update(f);
    if(!sky.dome.material.uniforms.uTelephoto.value)throw Error('Test requires telephoto');
    light.fill(0);trans.fill(0);
    for(let j=0;j<n;j++){
      study.value.set(-1,-1,(j+.5)/n,5);
      volume();sample(true);
    }
    for(const scale of shifts)for(const mode of modes){
      study.value.set(mode,0,0,scale);volume();
      for(const kernel of kernels){
        study.value.y=kernel;sample();
        evaluate([mode,kernel,scale].join('/'));
      }
    }
    r.setRenderTarget(null);show();
    if(t<tests.length)work.port2.postMessage(0);
    else{work.port1.close();work.port2.close();document.body.dataset.sky='done';document.body.dataset.ready='true';}
  };
  show();document.body.dataset.sky='running';work.port2.postMessage(0);
}
