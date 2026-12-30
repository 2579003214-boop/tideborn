import {readFileSync,writeFileSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
const file=process.argv[2]||'qa/tmp/flight/air.f32',dest=process.argv[3]||'src/assets/flight.bin';
const src=readFileSync(file);
const a=new Float32Array(src.buffer,src.byteOffset,src.length/4);
const [n,frames,fps,t0,w,chime]=a;
const span=2,rate=fps/span,m=Math.floor((frames-1)/span)+1;
const scale=640;
const coords=[64,8,0];
const tag=0x42524453;
if(n>1700||n<1||m<1||w!==12||src.length!==4*(8+w*n+3*n*frames))throw Error('Check source trajectories');
const size=32+w*n*4;
const buffer=Buffer.alloc(size+6*m*n);
new Uint32Array(buffer.buffer,0,4).set([tag,n,m,rate]);
new Float32Array(buffer.buffer,16,4).set([t0,scale,chime,w]);
new Float32Array(buffer.buffer,32,n*w).set(a.subarray(8,8+n*w));
const lo=buffer.subarray(size),hi=lo.subarray(3*n*m);
let err=0,axis=0,top=0;
for(let i=0;i<n;i++)for(let c=0;c<3;c++){
  let prev=0,step=0;
  const b=8+n*w+i*3+c;
  const index=(i+c*n)*m;
  for(let k=0;k<m;k++){
    const x=(a[b+k*n*span*3]-coords[c])*scale;
    let code=Math.round(x);
    if(Math.abs(code)>32767)throw Error('Increase coordinate range');
    const d=code-prev,e=k===1?d:d-step;
    step=d;prev=code;
    lo[index+k]=e&255;hi[index+k]=(e>>8)&255;
    if(k>2)axis=Math.max(axis,Math.abs(e));
    err+=Math.abs(code-x);
    top=Math.max(top,Math.abs(code-x));
  }
}
const packed=gzipSync(buffer,{level:9});
writeFileSync(dest,packed);
console.log({n,m,rate,bytes:packed.length,maxSecondDifference:axis,
  meanErrorMillimetres:err*1000/(scale*m*n*3),peak:top*1000/scale});
