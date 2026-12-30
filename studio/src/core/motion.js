import { Vector2, Vector3, Vector4, Quaternion, Matrix4 } from 'three';

export const PI = Math.PI, TAU = PI * 2, DEG = PI / 180;
export const { abs, sin, cos, tan, sqrt, atan2, min, max, pow, exp, floor } = Math;
export const clamp = (n, a = 0, b = 1) => n < a ? a : n > b ? b : n;
export const mix = (a, b, t) => a + (b-a) * t;
export const norm = (a, b, t) => clamp((t-a)/(b-a));
export const smooth = t => t*t*(3-2*t);
export const cubic = (a,b,t) => smooth(norm(a,b,t));
export const quint = t => t*t*t*(t*(6*t-15)+10);
// Horner evaluation can round just above 1 near the last key. A tiny
// negative remainder would select the wrong side of a visibility gate.
export const ease = (a,b,t) => clamp(quint(norm(a,b,t)));
export const bump = (a,b,c,d,t) => cubic(a,b,t)*cubic(d,c,t);
export const mod = (t,m) => t - floor(t/m)*m;
export const gauss = (x,m=0,r=1) => exp(-((x-m)**2)/(r*r));
export const bell = x => sin(clamp(x)*PI);
export const V2 = (x,y) => new Vector2(x,y);
export const V = (x,y,z) => new Vector3(x,y,z);
export const V4 = (x,y,z,w) => new Vector4(x,y,z,w);
export const Q = () => new Quaternion();
export const X = V(1,0,0), Y = V(0,1,0), Z = V(0,0,1);
export const rotate = (axis,angle) => Q().setFromAxisAngle(axis,angle);
export const fromBasis = (u,v,w) => Q().setFromRotationMatrix(new Matrix4().makeBasis(u,v,w));

// Every take must be repeatable, even when seeking backwards.
export function prng(seed) {
  let state = seed|0;
  const random = (a=0,b=1) => {
    state = state + 0x6d2b79f5 | 0;
    let z = Math.imul(state ^ (state>>>15), 1|state);
    z ^= z + Math.imul(z ^ (z>>>7), 61|z);
    return a + (b-a)*(((z ^ (z>>>14))>>>0)/4294967296);
  };
  random.int = (a,b) => floor(random(a,b+1));
  random.normal = (mean=0,sigma=1) => mean+sigma*sqrt(-2*Math.log(1-random()))*sin(random(0,TAU));
  random.pick = choices => choices[floor(random()*choices.length)];
  random.sphere = () => {
    const az = random(0,TAU), y = random(-1,1), r = sqrt(max(0,1-y*y));
    return V(cos(az)*r,y,sin(az)*r);
  };
  return random;
}

// Interpolate rows [abscissa,...channels] with non-uniform cubic Hermite
// splines. Profile curves use shape-preserving slopes at local extrema.
export function curve(rows,{shape=false,tension=0}={}) {
  const end = rows.length - 1, count=rows[0].length-1;
  if(end<1 || count<1)throw Error('A curve needs two knots');
  const h = [], slope = [], m = [];
  for(let i=0; i<end; i++) {
    h[i]=rows[i+1][0]-rows[i][0];
    if(h[i]<=0||rows[i+1].length!==count+1)throw Error('Bad curve knot at '+i);
    slope[i]=rows[i].slice(1).map((y,j)=>(rows[i+1][j+1]-y)/h[i]);
  }
  for(let i=0; i<=end; i++){
    m.push([]);
    for(let j=0;j<count;j++){
      let v;
      if(i===0 || i===end) v=slope[i===0?0:end-1][j];
      else {
        const a=h[i-1], b=h[i], l=slope[i-1][j], r=slope[i][j];
        v=shape ? l*r<=0 ? 0 : 3*(a+b)/((2*b+a)/l+(2*a+b)/r) : (l*b+r*a)/(a+b);
      }
      m[i].push(v*(1-tension));
    }
  }
  function at(t,out=[]) {
    let i=0;
    while(i<end-1 && rows[i+1][0]<t)i++;
    const u=clamp((t-rows[i][0])/h[i]), v=1-u;
    const d=h[i]*u*v, b=smooth(u);
    for(let j=0;j<count;j++) out[j]=mix(rows[i][j+1],rows[i+1][j+1],b)+d*(m[i][j]*v-m[i+1][j]*u);
    return out;
  }
  return at;
}
export const profile = rows => curve(rows,{shape:true});
export function scalar(rows,options={shape:true}){
  const f=curve(rows,options), tmp=[];
  return t=>f(t,tmp)[0];
}
export function path(rows,options) {
  const f=curve(rows,options), tmp=[];
  return (t,v=V())=>v.fromArray(f(t,tmp));
}

export function hash2(x,y,k=0) {
  let n=Math.imul(x,1597334677)^Math.imul(y,3812015801)^k;
  n=Math.imul(n^(n>>>16),0x7feb352d);
  n=Math.imul(n^(n>>>15),0x846ca68b);
  return ((n^(n>>>16))>>>0)/4294967296;
}
export function noise2(x,y,k=0) {
  const i=floor(x), j=floor(y), u=quint(x-i), v=quint(y-j);
  return mix(mix(hash2(i,j,k),hash2(i+1,j,k),u),mix(hash2(i,j+1,k),hash2(i+1,j+1,k),u),v);
}
export function fBm(x,y,n=4,k=0,d=.5) {
  let sum=0, amp=1, div=0;
  for(let i=0;i<n;i++){
    sum+=amp*noise2(x,y,k); div+=amp; amp*=d;
    const ox=x; x=1.68*x-1.22*y+101; y=1.22*ox+1.68*y+237;
  }
  return sum/div;
}
