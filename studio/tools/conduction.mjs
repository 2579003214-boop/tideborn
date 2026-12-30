// Light-induced excitation in the two bells. Only the arrival time on
// each patch of living tissue is stored. The moving surface and the
// emitted light are both evaluated from the score at playback time.
import './geometry-hook.mjs';
import {writeFile} from 'node:fs/promises';
import {V,TAU,clamp,mix} from '../src/core/motion.js';
import {drift,swim,bellAtPhase} from '../src/creatures/colony.js';
import {frame} from '../src/core/frame.js';
import {garden} from '../src/shots/garden.js';
import {GARDEN} from '../src/shots/plunge.js';

export const W=192,H=81;
const N=W*H;
const count=28,step=.045,origin=-.09;
const index=(x,y)=>x<0?y*W+W-1:x>=W?y*W:x+y*W;
const norm=Math.sqrt;
const ridge=2.19;

// First crossing of a constant incident irradiance, evaluated against
// the animated surface in its own coordinates. Do not assume contact.
export function sensor(a,s){
  const f=garden(frame(GARDEN+s),s),z=swim(a,s);
  const target=V().copy(f.ember).sub(z.p).applyQuaternion(z.q.invert()).divideScalar(a.r);
  let th=Math.atan2(target.z,target.x),u=.5,best=Infinity;
  const probe=V();
  function tryAt(x,y){
    if(y<0||y>1)return;
    const r=bellAtPhase(a,z.phase,x,y,probe).distanceToSquared(target);
    if(r<best){best=r;th=x;u=y;}
  }
  for(let i=0;i<=64;i++)tryAt(th,i/64);
  for(let d=.033;d>1.e-7;d*=.5){
    for(let j=0;j<3;j++){
      const b=th,t=u;
      for(let i=-1;i<=1;i++)for(let k=-1;k<=1;k++)tryAt(b+i*d,t+k*d);
    }
  }
  const d2=best*a.r*a.r;
  return {s,angle:(th+TAU)%TAU,u,gap:norm(d2)-f.ember.w,
    field:f.power/(d2+.00039+.84*f.ember.w**2)};
}
export function originOf(a){
  let below=a.answer-.25,above=below+.01;
  for(;above<a.answer+.7;above+=.01){
    if(sensor(a,above).field>ridge)break;
    below=above;
  }
  if(above>=a.answer+.7)throw Error('No exposure on bell '+a.id);
  for(let i=0;i<28;i++){
    const t=.5*(above+below);
    if(sensor(a,t).field>ridge)above=t;else below=t;
  }
  return sensor(a,above);
}

function poses(a){
  const p=V(),frames=[];
  for(let i=0;i<=count;i++){
    const phase=swim(a,a.answer+origin+step*i).phase;
    const data=new Float64Array(N*3);
    for(let j=0;j<H;j++)for(let k=0;k<W;k++){
      bellAtPhase(a,phase,k*TAU/W,j/(H-1),p);
      p.multiplyScalar(a.r).toArray(data,3*(j*W+k));
    }
    frames.push(data);
  }
  return frames;
}

export function conduction(a){
  const start=originOf(a),onset=start.s-a.answer;
  const speed=a.id===1?2.221:2.768;
  const posesAt=poses(a);
  const t=new Float64Array(N);t.fill(100.);
  const at=V();
  const source=bellAtPhase(a,swim(a,start.s).phase,start.angle,start.u).multiplyScalar(a.r);
  const x0=Math.round(start.angle*W/TAU),y0=Math.round(start.u*(H-1));
  for(let y=y0-1;y<=y0+1;y++)for(let x=x0-1;x<=x0+1;x++){
    const id=index(x,y);
    bellAtPhase(a,swim(a,start.s).phase,TAU*x/W,y/(H-1),at);
    t[id]=onset+at.multiplyScalar(a.r).distanceTo(source)/speed;
  }
  const stencil=[[0,-1],[1,-1],[1,0],[1,1],[0,1],[-1,1],[-1,0],[-1,-1]];
  const near=new Int32Array(N*8);
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){
    const id=x+y*W;
    for(const [j,[dx,dy]] of stencil.entries()){
      near[8*id+j]=y+dy<0||y+dy>=H?-1:index(x+dx,y+dy);
    }
  }
  const edge=new Float64Array(40);
  // Minimize linear interpolation of arrival time along a triangle
  // edge plus the remaining distance to its opposite vertex. Adjacent
  // octants are considered in the local metric at the estimated arrival.
  function update(id,guess){
    const u=clamp((guess-origin)/step,0,count-.0001);
    const k=Math.floor(u),w=u-k;
    const p=posesAt[k],q=posesAt[k+1],b=id*3;
    const X=mix(p[b],q[b],w),Y=mix(p[b+1],q[b+1],w),Z=mix(p[b+2],q[b+2],w);
    let best=t[id];
    for(let i=0;i<8;i++){
      const a=near[8*id+i],j=i*5;
      if(a<0||t[a]>=best){edge[j+3]=100;continue;}
      const b=a*3;
      const x=mix(p[b],q[b],w)-X,y=mix(p[b+1],q[b+1],w)-Y,z=mix(p[b+2],q[b+2],w)-Z;
      const r=x*x+y*y+z*z;
      edge[j]=x;edge[j+1]=y;edge[j+2]=z;edge[j+3]=t[a];edge[j+4]=r;
      best=Math.min(best,t[a]+norm(r)/speed);
    }
    for(let i=0;i<8;i++){
      const l=i*5,r=((i+1)&7)*5;
      const ta=edge[l+3],tb=edge[r+3];
      if(ta>=best||tb>=best)continue;
      const x=edge[r]-edge[l],y=edge[r+1]-edge[l+1],z=edge[r+2]-edge[l+2];
      const l2=x*x+y*y+z*z;
      const diff=(tb-ta)*speed;
      if(diff*diff>=l2*.999999||l2<1.e-16)continue;
      const len=norm(l2),slope=diff/len;
      const proj=-(edge[l]*x+edge[l+1]*y+edge[l+2]*z)/len;
      const height=norm(Math.max(0,edge[l+4]-proj*proj)),side=norm(1-slope*slope);
      const location=proj-height*slope/side;
      if(location<=0||location>=len)continue;
      const v=ta+(proj*slope+height*side)/speed;
      if(v>=ta&&v>=tb)best=Math.min(best,v);
    }
    t[id]=best;
  }
  const predict=new Float64Array(N),fixed=t.slice();
  predict.fill(onset+.23);
  const residual=[];
  for(let pass=0;pass<6;pass++){
    t.set(fixed);
    for(let sweep=0;sweep<3;sweep++){
      for(const [dx,dy] of [[1,1],[-1,-1],[-1,1],[1,-1]]){
        for(let y=dy>0?0:H-1;y>=0&&y<H;y+=dy){
          for(let x=dx>0?0:W-1;x>=0&&x<W;x+=dx){
            const id=x+y*W;
            update(id,predict[id]);
          }
          if(y===0){
            const top=Math.min(...t.subarray(0,W));
            t.fill(top,0,W);
          }
        }
      }
    }
    let change=0;
    for(let i=0;i<N;i++)change=Math.max(change,Math.abs(t[i]-predict[i]));
    residual.push(change);predict.set(t);
    if(change<.00001)break;
  }
  return {start,onset,speed,t,residual};
}
export async function create(){
  const values=new Uint8Array(4*N);
  for(const [i,a] of drift.slice(0,2).entries()){
    const {start,onset,speed,t,residual}=conduction(a);
    console.log('Bell',a.id,start,'onset',onset,'speed',speed,'range',Math.min(...t),Math.max(...t),'residual',residual);
    if(residual.at(-1)>.0002||!(Math.min(...t)>-.1&&Math.max(...t)<.9))
      throw Error('Arrival field has not converged');
    for(let k=0;k<N;k++){
      const code=Math.round((t[k]+.1)*65535);
      values[4*k+2*i]=code>>8;values[4*k+2*i+1]=code&255;
    }
  }
  await writeFile(new URL('../src/assets/lumen.bin',import.meta.url),values);
}
if(process.argv[1]?.endsWith('conduction.mjs'))await create();
