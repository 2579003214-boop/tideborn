import {gunzipSync} from 'fflate';
import {V,V4,Q,X,Y,Z,cos,sin,abs,clamp,cubic,mix,min,max,sqrt,floor,TAU,prng} from '../core/motion.js';
import zipped from '../assets/currentLines.bin';

// Positions and circulation of seven material filaments shed behind
// the moving animal. Time and distance behind a fin are independent axes.
export function decodeCurrent(cache=zipped){
  const a=gunzipSync(cache);
  const [magic,n,m,k,hz,fps]=new Int32Array(a.buffer,a.byteOffset,6);
  const [first,scale]=new Float32Array(a.buffer,a.byteOffset+24,2);
  const N=n*m*k;
  if(magic!==0x53555246||a.length!==32+N*8||k<4||n<2||m!==7)throw Error('尾流轨迹不完整');
  const lo=a.subarray(32),hi=lo.subarray(3*N),alpha=hi.subarray(3*N),strength=alpha.subarray(N);
  const field=new Float32Array(5*N);
  const skip=m*k*5;
  for(let j=0;j<m;j++)for(let l=0;l<k;l++){
    const slot=j*k+l;
    for(let dim=0;dim<3;dim++){
      let v=0,p=0;
      for(let t=0,b=(slot*3+dim)*n,o=slot*5+dim;t<n;t++,o+=skip,b++){
        const q=lo[b]|hi[b]<<8;
        const delta=(q>>>1)^-(q&1);
        if(t===1)v=0;
        p+=v+=delta;
        field[o]=p*scale;
      }
    }
    for(let t=0,b=j*n*k+l,o=slot*5;t<n;t++,o+=skip,b+=k){
      field[o+3]=(alpha[b]-128)/33;
      field[o+4]=strength[b]/255;
    }
  }
  return {n,m,k,hz,fps,first,field};
}
const origin=V(),axis=V(),span=V(),up=V(),a=V(),delta=V(),old=V();
const change=Q();
const samples=2943;
function makeCells(){
  const rng=prng(75537),list=[];
  for(let i=0;i<samples;i++){
    const strand=rng.pick([0,1,1,2,3,4,5,5,6]);
    list.push({strand,offset:rng(),k:rng(),seed:rng(),size:rng()**3,rank:rng(),wobble:rng()});
  }
  return list;
}
export class Vortices{
  constructor(cache=zipped){
    const sheet=this.field=decodeCurrent(cache);
    const {m,k}=sheet;
    this.lines=new Float32Array(4*m*k*3);
    this.bubbles=makeCells();
  }
  update(t,offset=origin){
    const {lines:data}=this;
    const {n,m,k,hz,fps,first,field:p}=this.field;
    const frame=clamp((t-first)*fps,0,n-1);
    const i=min(n-2,floor(frame));
    const s=frame-i,q=1-s,spanSize=k*m*5;
    const A=-.5*s*q*q,D=-.5*s*s*q,C=s*s*(3-2*s)-A,B=1-A-C-D;
    let first0=max(0,i-1)*spanSize,first1=i*spanSize,first2=first1+spanSize,first3=min(n-1,i+2)*spanSize;
    function at(d){
      return A*p[first0+d]+B*p[first1+d]+C*p[first2+d]+D*p[first3+d];
    }
    const nd=k*4;
    for(let stream=0;stream<m;stream++){
      const line=stream*nd*3;
      for(let j=0,ix=line;j<k;j++,ix+=4){
        const base=(stream*k+j)*5;
        data[ix]=at(base)-offset.x;data[ix+1]=at(base+1)-offset.y;data[ix+2]=at(base+2)-offset.z;
        data[ix+3]=at(base+3);data[ix+nd+3]=clamp(at(base+4));
      }
      for(let j=0,o=line;j<k;j++,o+=4){
        a.fromArray(data,j?o-4:o);axis.fromArray(data,j<k-1?o+4:o).sub(a);
        if(axis.lengthSq()<1.e-9)axis.set(-1,0,0);
        axis.normalize();
        if(j===0){
          up.crossVectors(axis,abs(axis.z)>.973?Y:Z).normalize();
          span.crossVectors(up,axis);
        }else{
          change.setFromUnitVectors(old,axis);
          up.applyQuaternion(change);
          span.crossVectors(up,axis).normalize();
          up.crossVectors(axis,span);
        }
        old.copy(axis);
        span.toArray(data,o+nd);
        up.toArray(data,o+2*nd);
        const age=j/hz;
        data[o+2*nd+3]=sqrt(age+.0036);
      }
    }
    this.time=t;
  }
  // Air travels outwards in the same vortex as the cold light. Large
  // bubbles leave the helical core earlier and continue upward.
  air(group,amount=1){
    if(amount<=.001)return;
    const {k,hz}=this.field,nd=4*k;
    const t=this.time,d=this.lines;
    for(const v of this.bubbles){
      const {strand,offset,seed,size,rank,wobble}=v;
      const main=strand<4?1:.59;
      const period=(k-1)/hz;
      const age=(t+offset*period)%period;
      const birth=t-age;
      const fade=cubic(48.75,49.74,birth)*cubic(.009,.15,age)*cubic(period,1.927,age);
      if(fade<=.001)continue;
      const f=age*hz,l=min(k-2,floor(f)),s=f-l,w=1-s;
      const root=strand*nd*3+l*4;
      const sample=i=>d[root+i]*w+d[root+i+4]*s;
      const gamma=sample(3),energy=sample(nd+3);
      const radius=(.0016+.0112*size)*(.541+.641*energy)*(.845+.167*wobble)*main;
      const theta=TAU*v.k+gamma*(1.934+.62*rank)*Math.log1p(3.721*age);
      const distance=(.036+.224*sqrt(age)+.049*age)*(rank+.091)*(1.04+.291*energy);
      const x=cos(theta)*distance,y=sin(theta)*distance;
      const bob=.011*sin(5.14*t+18.821*rank)*age;
      const lift=age*(.037+.308*size+.088*wobble)*cubic(.084,1.19,age);
      const a=sample(0)+x*sample(nd)+y*sample(nd*2)+bob;
      const b=sample(1)+x*sample(nd+1)+y*sample(nd*2+1)+lift;
      const c=sample(2)+x*sample(nd+2)+y*sample(nd*2+2)+.067*age*sin(t*2.42+37.1*wobble);
      group.place(a,b,c,radius,seed,age,clamp(fade*amount*(.261+.718*energy)));
    }
  }
}
