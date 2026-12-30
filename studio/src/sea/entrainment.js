import {gunzipSync} from 'fflate';
import {V,clamp,cubic,floor,max,min,sin,cos,PI,TAU,mix} from '../core/motion.js';
import compressed from '../assets/vortex.bin';

// Piecewise non-uniform Hermite time samples, shared across the plume.
// A particle's initial position and first two finite differences are exact
// to the grid. Subsequent samples use the acceleration as the residual.
export class Plume {
  constructor(cache=compressed) {
    const a=gunzipSync(cache);
    const [n,rate,frames,knots,k,items]=new Int32Array(a.buffer,a.byteOffset,6);
    const bytes=24+2*(k+3*frames*knots+n*6+items*3);
    if(bytes!==a.length||rate<1||n<1||frames<2)throw Error('气泡轨迹数据不完整');
    const b=new Int16Array(a.buffer,a.byteOffset+24);
    const times=this.times=Float32Array.from(b.subarray(0,k),x=>x/rate);
    const lineSize=frames*knots*3;
    const torus=this.torus=Float32Array.from(b.subarray(k,k+lineSize),x=>x/32768);
    const header=b.subarray(k+lineSize,k+lineSize+n*6);
    const low=a.subarray(24+2*(k+lineSize+n*6)),high=low.subarray(items*3);
    const p=this.p=new Float32Array(items*3);
    const bead=this.bead=new Float32Array(n*4);
    let start=0;
    for(let i=0;i<n;i++){
      const birth=header[i*6+4],index=header[i*6+5];
      const step=birth<=22?1/32768:1/8192;
      const end=start+(k-birth)*3;
      for(let dim=0;dim<3;dim++){
        const base=header[i*6+dim]/1024;
        let v=0,q=0;
        for(let j=start+dim;j<end;j+=3){
          const dx=low[j]|high[j]<<8;
          v+=(dx>>>1)^-(dx&1);
          q+=v;
          p[j]=base+q*step;
        }
      }
      bead[i*4]=start-birth*3;
      bead[i*4+1]=birth;
      bead[i*4+2]=(header[i*6+3]&65535)/2200000;
      bead[i*4+3]=index/120;
      start=end;
    }
    if(start!==items*3)throw Error('气泡采样长度不匹配');
    Object.assign(this,{rate,frames,knots,k,n});
  }
  draw(group,t,scale=1){
    const {p,bead,times}=this;
    t=clamp(t,times[0],times[times.length-1]);
    let a=0;
    while(a<this.k-2 && t>times[a+1])a++;
    const b=a+1,c=max(0,a-1),d=min(this.k-1,b+1);
    const dt=times[b]-times[a],s=(t-times[a])/dt;
    const l=s*(1-s)*dt;
    const A=-l*(1-s)/(times[b]-times[c]);
    const D=-l*s/(times[d]-times[a]);
    const C=(3-2*s)*s*s-A,B=1-D-C-A;
    const past=3*c,future=3*d;
    const ia=3*a,ib=3*b;
    for(let i=0;i<bead.length;i+=4){
      const first=bead[i+1];
      if(first>b)break;
      const age=t-bead[i+3];
      if(age<=0)continue;
      const w=bead[i+2]*scale*cubic(0,.147,age);
      const j=bead[i];
      const h=j+(first>c?first*3:past),k=j+(first>a?first*3:ia);
      const m=j+ib,n=j+future;
      let x=A*p[h]+B*p[k]+C*p[m]+D*p[n];
      let y=A*p[h+1]+B*p[k+1]+C*p[m+1]+D*p[n+1];
      let z=A*p[h+2]+B*p[k+2]+C*p[m+2]+D*p[n+2];
      if(y<0)group.place(x,y,z,w*cubic(0,-.016,y),i*.001339,age);
    }
  }
  // Cyclic Catmull-Rom at a material coordinate on the leading filament.
  strand(t,u,point=V()){
    const {knots:N,torus:p}=this;
    const frame=clamp(t*this.rate,0,this.frames-1);
    const k=min(this.frames-2,floor(frame)),r=frame-k,offset=k*N;
    const x=(u-floor(u))*N,i=floor(x),s=x-i,m=1-s,j=min(i,N-1);
    const left=(offset+(j+N-1)%N)*3,center=(offset+j)*3;
    const right=(offset+(j+1)%N)*3,next=(offset+(j+2)%N)*3;
    const w0=-.5*s*m*m,w3=-.5*m*s*s,w2=s*s*(3-2*s)-w0,w1=1-w0-w2-w3;
    const channel=d=>{
      const a=p[d+left]*w0+p[d+center]*w1+p[d+right]*w2+p[d+next]*w3;
      d+=3*N;
      const b=p[d+left]*w0+p[d+center]*w1+p[d+right]*w2+p[d+next]*w3;
      return a+(b-a)*r;
    };
    return point.set(channel(0),channel(1),channel(2));
  }
}
