import {DataUtils} from 'three';
import {BANDS,N,spectrum,evaluateBand} from '../sea/spectrum.js';
import {prng} from '../core/motion.js';

// Numerical device checks. This only reads scalar wave fields, never the
// viewport. Compare against an independent O(n²) superposition at locations
// including the wrap boundary, the centre and reproducible random probes.
export function auditFFT(film,f){
  const {stage,ocean}=film;
  const fft=ocean.spectrum;
  const target=fft.src;
  const raw=fft.fullPrecision?new Float32Array(N*N*12):new Uint16Array(N*N*12);
  if(!stage.hdr||!f.sea||!fft.u.uWaving.value)return 'no floating-point ocean';
  stage.renderer.readRenderTargetPixels(target,0,0,3*N,N,raw);
  const rng=prng(902378);
  let report=[];
  for(let band=0;band<3;band++){
    const data=spectrum(band);
    const b=BANDS[band];
    let mean=0,peak=0,maxValue=0;
    const lim=28;
    for(let j=0;j<lim;j++){
      const [i,k]=[[0,0],[N-1,0],[N-1,N-1],[3,N-5],[N/2,N/2]][j]||[rng.int(0,N-1),rng.int(0,N-1)];
      const ref=evaluateBand(data,fft.u.uWaterTime.value,i*b.length/N,k*b.length/N,b.length);
      const off=(k*N*3+band*N+i)*4;
      const expected=[ref.height,ref.dx,ref.dz];
      let idx=0;
      for(const channel of [0,2,3]){
        const value=raw[off+channel];
        const v=(fft.fullPrecision?value:DataUtils.fromHalfFloat(value))/1024;
        const err=Math.abs(v-expected[idx++])/b.rms;
        peak=Math.max(peak,err);
        mean+=err*err;
        maxValue=Math.max(maxValue,Math.abs(v));
      }
    }
    const rms=Math.sqrt(mean/(3*lim));
    const limit=fft.fullPrecision?.00016:.004;
    const status=(rms<limit && peak<limit*4 && maxValue>.65*b.rms)?'PASS':'FAIL';
    report.push(status+' '+b.length+'m rms='+(100*rms).toFixed(5)+'% peak='+(100*peak).toFixed(5)+'%');
  }
  return report.join('   ');
}
