import {marks,WIDTH,HEIGHT} from './letterforms.js';

const lerp=(a,b,t)=>a+t*(b-a);

// Read the small, absolute-command subset used in the hand lettering.
// Each loop has its own winding. A crossing parity test preserves the
// counters of the Roman capitals, including the two bowls of B.
export function outline(mark){
  const {d,x,y,sx,sy}=mark;
  const words=d.match(/[MLCQZ]|-?(?:\d+\.)?\d+/g);
  let i=0;
  const ink=[];
  let from=null,start=null;
  function push(a){
    if(from&&(a[0]!==from[0]||a[1]!==from[1]))ink.push([...from,...a]);
    from=a;
  }
  const point=()=>[x+(+words[i++])*sx,y+(+words[i++])*sy];
  while(i<words.length){
    const op=words[i++];
    if(op==='M'){start=from=point();continue;}
    if(op==='Z'){push(start);from=start=null;continue;}
    if(op==='L'){push(point());continue;}
    if(op==='Q'||op==='C'){
      const a=from,b=point(),c=point(),e=op==='C'?point():null;
      const u=b[0]*2-a[0]-c[0],v=b[1]*2-a[1]-c[1];
      const error=Math.hypot(u,v)+(e?Math.hypot(c[0]*2-b[0]-e[0],c[1]*2-b[1]-e[1]):0.);
      const n=Math.max(3,Math.ceil(Math.sqrt(error*3.36)));
      for(let j=1;j<=n;j++){
        const f=j/n,g=1.-f;
        push(e?[0,1].map(k=>a[k]*g*g*g+3*b[k]*f*g*g+3*c[k]*g*f*f+e[k]*f*f*f)
              :[0,1].map(k=>a[k]*g*g+2*b[k]*f*g+c[k]*f*f));
      }
      continue;
    }
    throw Error('Unexpected pen command '+op);
  }
  if(from)throw Error('Unclosed glyph contour');
  return ink;
}
const SPACING=2;
export function cutLettering(){
  const nx=WIDTH/SPACING,ny=HEIGHT/SPACING;
  const range=12;
  const z=new Uint8Array(nx*ny);
  let stamp=new Float32Array(1);
  const cross=Array.from({length:ny},()=>[]);
  for(const mark of marks){
    const edges=outline(mark).map(e=>e.map(v=>v/SPACING-.5));
    const xl=Math.max(0,Math.floor(Math.min(...edges.map(e=>e[0]))-range));
    const xr=Math.min(nx-1,Math.ceil(Math.max(...edges.map(e=>e[0]))+range));
    const yl=Math.max(0,Math.floor(Math.min(...edges.map(e=>e[1]))-range));
    const yr=Math.min(ny-1,Math.ceil(Math.max(...edges.map(e=>e[1]))+range));
    const width=xr-xl+1,n=width*(yr-yl+1);
    if(stamp.length<n)stamp=new Float32Array(n);
    stamp.fill(range*range,0,n);
    for(let y=yl;y<=yr;y++)cross[y].length=0;
    for(const [x0,y0,x1,y1] of edges){
      const dx=x1-x0,dy=y1-y0,inv=1./(dx*dx+dy*dy);
      const a=Math.max(xl,Math.ceil(Math.min(x0,x1)-range));
      const b=Math.min(xr,Math.floor(Math.max(x0,x1)+range));
      const c=Math.max(yl,Math.ceil(Math.min(y0,y1)-range));
      const d=Math.min(yr,Math.floor(Math.max(y0,y1)+range));
      for(let y=c;y<=d;y++){
        if((y0>y)!==(y1>y))cross[y].push(x0+dx*(y-y0)/dy);
        const row=(y-yl)*width-xl;
        const v=y-y0;
        for(let x=a;x<=b;x++){
          const u=x-x0;
          let t=(u*dx+v*dy)*inv;
          t=t<0?0:t>1?1:t;
          const p=u-t*dx,q=v-t*dy;
          const dist=p*p+q*q;
          if(dist<stamp[row+x])stamp[row+x]=dist;
        }
      }
    }
    for(let y=yl;y<=yr;y++){
      const r=cross[y];
      r.sort((a,b)=>a-b);
      let k=0;
      const row=(y-yl)*width-xl;
      for(let x=xl;x<=xr;x++){
        while(k<r.length&&r[k]<x)k++;
        const d=Math.sqrt(stamp[row+x]);
        const coverage=Math.round(127.5+(k&1?1:-1)*d*127.5/range);
        const i=y*nx+x;
        if(coverage>z[i])z[i]=coverage;
      }
    }
  }
  return {z,nx,ny,range:range*SPACING};
}
