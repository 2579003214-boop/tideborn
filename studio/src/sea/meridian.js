import {gunzipSync} from 'fflate';
import {min,max,abs,clamp,mix,floor} from '../core/motion.js';
import compressed from '../assets/rim.bin';

// A radial level set has a multivalued height. Store the entire section
// (including the underside of the rolled lip), ordered along the interface.
export class Meridian{
  constructor(buffer=compressed){
    const bytes=gunzipSync(buffer);
    const {buffer:data,byteOffset:b}=bytes;
    const [n,m,u,v]=new Uint32Array(data,b,4);
    const [rad,bottom,top,step,range,start]=new Float32Array(data,b+16,6);
    if(!n||!m||40+n*m*4+u*v*m!==bytes.length)throw Error('水冠剖面数据不完整');
    Object.assign(this,{n,m,u,v,rad,bottom,top,step,range,start,end:start+step*(m-1)});
    this.volume=bytes.subarray(40+n*m*4);
    const c=new Uint16Array(data,b+40,2*n*m);
    for(let i=2*n;i<c.length;i++)c[i]+=c[i-2*n];
    for(let j=0;j<m;j++)for(let i=2*n*j+2;i<2*n*(j+1);i++)c[i]+=c[i-2];
    const sections=this.sections=new Float32Array(c.length);
    for(let i=0;i<c.length;i+=2){
      sections[i]=c[i]*rad/65535;
      sections[i+1]=bottom+c[i+1]*(top-bottom)/65535;
    }
  }
  fraction(t){return clamp((t-this.start)/this.step,0,this.m-1);}
  trace(t,line){
    const {n,m,sections:c}=this;
    const s=this.fraction(t),k=min(m-2,floor(s)),x=s-k;
    const a=max(0,k-1)*2*n,b=k*2*n,d=(k+1)*2*n,e=min(m-1,k+2)*2*n;
    const f=.5*x*(1-x),w0=-f*(1.-x),w3=-f*x;
    const w1=1.-x-w0-w0+w3,w2=x-w3-w3+w0;
    for(let i=0,j=0;i<2*n;i+=2,j+=4){
      line[j]=c[a+i]*w0+c[b+i]*w1+c[d+i]*w2+c[e+i]*w3;
      line[j+1]=c[a+i+1]*w0+c[b+i+1]*w1+c[d+i+1]*w2+c[e+i+1]*w3;
    }
    // Derivatives are taken after time interpolation. A five-tap stencil
    // removes sub-cell quantization, without rounding out the edge.
    const last=(n-1)*4;
    for(let i=0;i<=last;i+=4){
      const l=max(0,i-4),p=max(0,i-8),r=min(last,i+4),q=min(last,i+8);
      const dr=line[q]-line[p]+2.*(line[r]-line[l]);
      const dy=line[q+1]-line[p+1]+2.*(line[r+1]-line[l+1]);
      const inv=1./Math.max(.0000001,Math.hypot(dr,dy));
      line[i+2]=dr*inv;
      line[i+3]=dy*inv;
    }
    line[2]=line[last+2]=1;
    line[3]=line[last+3]=0;
    return (s+.5)/m;
  }
}
