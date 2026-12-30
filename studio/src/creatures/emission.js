import {abs,cubic,sin,exp} from '../core/motion.js';

// Keep low frequencies identical to releaseTime() in hatching.glsl.
// The last closed contour contracts around the near eye.
export const CHIME=91.891;
export const releaseTime=p=>{
  const d=p.x+9.974;
  const body=Math.min(.183+.251*d,3.401-.116*(p.x-3));
  const fin=cubic(1.611,5.39,abs(p.z))*cubic(-6.2,-2.7,p.x);
  const shoulder=.478*cubic(-.94,1.42,p.x)*cubic(4.216,1.89,p.x);
  const orbit=exp(-(((p.x-1.411)*2.22)**2+((p.y-.078)*2.251)**2+((p.z-1.56)*1.615)**2));
  const spine=-.104*p.y+.041*sin(3.16*p.y+.654*p.x+2.229*p.z);
  const curl=.041*sin(p.x*1.632+2.247*p.y-2.631*p.z+.92)
    +.029*sin(p.z*4.734+p.y*4.44-3.93*p.x);
  let t=body+shoulder*(.681+.319*cubic(-.379,1.18,p.z))+.174*orbit-.802*fin;
  t=Math.min(t,3.695-.029*abs(p.z));
  return Math.max(.038+.031*abs(p.z),t+spine+curl);
};
