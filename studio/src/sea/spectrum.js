// The three patches resolve swells, gravity waves and short capillary
// ripples. Units are metres and seconds. h0(k) and h0*(-k) share a texel.
// A two-dimensional real wave can therefore be requested at any time.
import {prng,TAU,PI,cos,sin,exp,sqrt,cubic,clamp,mix} from '../core/motion.js';

export const BANDS=[
  {length:131.0, low:.072, peak:.208, high:2.792, rms:.216, angle:0, weight:5.8, back:.059},
  {length:18.78, low:1.49, peak:2.28, high:19.88,rms:.0346,angle:.46365,weight:3.15,back:.128},
  {length:2.417, low:11.78,peak:18., high:151.14,rms:.00427,angle:-.71372,weight:2.57,back:.211}
];
export const N=128;
export const WIND=1.79;
export function reverseBits(value,n=N){
  let r=0;
  for(let step=n;step>1;step>>=1){r=(r<<1)|(value&1);value>>=1;}
  return r;
}
export function dispersion(k){
  return sqrt(9.81*k*(1.+.00000743*k*k)*Math.tanh(k*48.));
}
function strength(b,k,a){
  if(k<=b.low || k>=b.high)return 0;
  const s=k<b.peak?.155:.186;
  const weight=exp(-.5*((k/b.peak-1.)/s)**2);
  const peaked=(1.+1.97*weight)*exp(-.79*(b.peak/k)**2);
  const forward=Math.pow(Math.max(0.,cos(a)),b.weight);
  const backward=Math.pow(Math.max(0.,-cos(a)),b.weight*.74);
  const directional=.041+forward+b.back*backward;
  const gate=cubic(b.low,b.peak*1.25,k)*cubic(b.high,b.high*.62,k);
  return gate*peaked*directional/Math.pow(k,3.931);
}
export function spectrum(band,n=N){
  const b=BANDS[band];
  const {length:L}=b;
  const k0=TAU/L;
  const rng=prng(708523+band*9382);
  const uniform=new Float32Array(n*n*4),kmap=new Float32Array(n*n*4);
  let energy=0;
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const u=i<n/2?i:i-n,v=j<n/2?j:j-n;
    const k=Math.hypot(u,v)*k0;
    const a=Math.atan2(v,u)-(WIND+b.angle);
    const variance=(i===n/2 || j===n/2)?0:strength(b,k,a);
    const coeff=sqrt(variance)*.707106781;
    const p=4*(j*n+i);
    const x=coeff*rng.normal(),y=coeff*rng.normal();
    uniform[p]=x;uniform[p+1]=y;
    kmap[p]=u*k0/(k||1);
    kmap[p+1]=v*k0/(k||1);
    kmap[p+2]=k/k0*(1./12.);
    kmap[p+3]=dispersion(k);
    energy+=2.*(x*x+y*y);
  }
  const scale=b.rms/sqrt(energy);
  for(let i=0;i<uniform.length;i++)uniform[i]*=scale;
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const q=4*(((n-j)%n)*n+((n-i)%n));
    const p=4*(j*n+i);
    uniform[p+2]=uniform[q];
    uniform[p+3]=-uniform[q+1];
  }
  return {h0:uniform,k:kmap,n};
}
export function fftInput(n=N){
  const count=BANDS.length;
  const h0=new Float32Array(n*n*count*4);
  const k=h0.slice();
  for(let l=0;l<count;l++){
    const band=spectrum(l,n);
    for(let j=0;j<n;j++)for(let i=0;i<n;i++){
      const x=reverseBits(i,n),z=reverseBits(j,n);
      const p=4*(j*n+i),q=4*((z*count+l)*n+x);
      for(let u=0;u<4;u++){
        h0[q+u]=band.h0[p+u];
        k[q+u]=band.k[p+u];
      }
    }
  }
  return {h0,k};
}

export function evaluateBand(data,t,x,z,L){
  // Direct quadrature is used only by the physics tests, and to locate
  // individual surfaces for a camera or an emitter in the studio.
  const {k,h0,n}=data;
  const result={height:0,dx:0,dz:0,slopeX:0,slopeZ:0,velocity:0};
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const p=4*(j*n+i);
    if(h0[p]===0&&h0[p+1]===0)continue;
    const frequency=k[p+3];
    const kx=(i<n/2?i:i-n)*TAU/L,kz=(j<n/2?j:j-n)*TAU/L;
    const angle=kx*x+kz*z-frequency*t;
    const s=sin(angle),c=cos(angle);
    const h=2*(c*h0[p]-s*h0[p+1]);
    const d=-2*(s*h0[p]+c*h0[p+1]);
    result.height+=h;
    result.dx+=d*k[p];result.dz+=d*k[p+1];
    result.slopeX+=d*kx;result.slopeZ+=d*kz;
    result.velocity-=frequency*d;
  }
  return result;
}
