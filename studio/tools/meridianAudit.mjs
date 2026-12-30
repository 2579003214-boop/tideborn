import './geometry-hook.mjs';
import {frame} from '../src/core/frame.js';
import {impact,DIVE} from '../src/shots/impact.js';
import {CONTACT,RADIUS,POOL} from '../src/shots/dewdrop.js';
import {lip,frieze,spray} from '../src/sea/instability.js';
import {PI,TAU,cubic} from '../src/core/motion.js';
const {Meridian}=await import('../src/sea/meridian.js');

export function stability(slices=5){
  const mx=new Meridian(),r=new Float32Array(mx.n*4),old=new Float32Array(r.length);
  let hi=-10,low=100,step=11,maxstep=0,volmin=100,volmax=-100,jump=0,maxNormError=0,axisJerk=0;
  let volumeMean=0;
  const last=(mx.m-1)*slices;
  for(let i=0;i<=last;i++){
    const t=mx.start+i/slices*mx.step;
    mx.trace(t,r);
    let vol=0;
    if(i)axisJerk=Math.max(axisJerk,Math.abs(r[1]-old[1]));
    for(let k=0;k<r.length;k+=4){
      if(i)jump=Math.max(jump,Math.hypot(r[k]-old[k],r[k+1]-old[k+1]));
      if(k){
        // Shell volume, integrated on the ordered profile including overhangs.
        const area=.5*(r[k+1]+r[k-3]);
        vol+=Math.PI*(r[k]*r[k]-r[k-4]*r[k-4])*area;
        const ds=Math.hypot(r[k]-r[k-4],r[k+1]-r[k-3]);
        step=Math.min(step,ds);maxstep=Math.max(maxstep,ds);
      }
      hi=Math.max(hi,r[k+1]);low=Math.min(low,r[k+1]);
      maxNormError=Math.max(maxNormError,Math.abs(1.-r[k+2]*r[k+2]-r[k+3]*r[k+3]));
    }
    old.set(r);
    volmin=Math.min(volmin,vol);volmax=Math.max(volmax,vol);
    volumeMean+=vol/(last+1);
  }
  return {hi,low,step,maxstep,volmin,volmax,jump,axisJerk,maxNormError,volumeMean,volume:4*Math.PI/3};
}
export function jetClearance(hz=240){
  const m=new Meridian(),r=new Float32Array(m.n*4);
  let minD=100,nearest,minDepth=1,most=0;
  const rim=[];
  const start=CONTACT,end=DIVE;
  let n=0;
  const beads={place(x,y,z,r){
    if(!Number.isFinite(x+y+z+r)||r<0)throw Error('Invalid airborne droplet');
    if(r>0)n++;
  }};
  for(let i=0;i<=Math.ceil((end-start)*hz);i++){
    const t=Math.min(end-1.e-7,start+i/hz);
    const f=impact(frame(t),t-POOL);
    const s=f.crown.time;
    m.trace(s,r);
    const p=f.eye.clone().sub(f.crown.origin).divideScalar(RADIUS);
    const phi=Math.atan2(p.z,p.x);
    const radial=Math.hypot(p.x,p.z);
    for(let j=0;j<r.length;j+=4){
      // The top is a bending jet, not a vertical cylinder. The same
      // axis shift is applied on the GPU in sheet.glsl.
      const ht=r[j+1];
      const lean=cubic(2.458,3.19,s)*cubic(2.77,.766,r[j])*Math.max(0,ht-.06);
      const dx=.061*lean*Math.sin(.853*ht-2*s);
      const dz=.034*lean*Math.cos(.49*ht-s);
      const off=lean?Math.hypot(p.x-dx,p.z-dz):radial;
      const dist=Math.hypot(r[j]-off,ht-p.y);
      if(dist<minD){
        minD=dist;
        nearest=t;
      }
    }
    minDepth=Math.min(minDepth,f.focus);
    n=0;
    spray(beads,f);
    most=Math.max(most,n);
    frieze(phi,s,rim);
    if(!rim.every(Number.isFinite))throw Error('Invalid angular profile');
  }
  return {minD,nearest,minDepth,most};
}
if(process.argv[1]?.endsWith('meridianAudit.mjs'))console.log(stability(),jetClearance());
