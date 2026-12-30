import {Matrix4} from 'three';
import {gunzipSync} from 'fflate';
import {V,Q,Y,Z,clamp,mix,floor,abs,cos,sin,sqrt,max,min,cubic,TAU} from '../core/motion.js';
import compressed from '../assets/current.bin';
import {SchoolShadow} from './schoolShadow.js';

// World-space positions, continuous sign quaternions, tail phase, stroke,
// and local turn. Direction changes are limited by what the body can do.
// The transported frame remains stable when the school swims through vertical.
const stride=10;
export class Formation{
  constructor(cache=compressed,offset=V()){
    this.origin=offset;
    const a=gunzipSync(cache);
    const [magic,count,frames,rate]=new Int32Array(a.buffer,a.byteOffset,4);
    const [t0,h]=new Float32Array(a.buffer,a.byteOffset+16,2);
    if(magic!==0x53494c56 || a.length!==24+count*(6+frames*6) || rate<1 || frames<4)throw Error('鱼群运动数据不完整');
    Object.assign(this,{count,frames,rate,t0});
    const track=this.track=new Float32Array(stride*count*frames);
    this.deep=new SchoolShadow(count);
    this.p=new Float32Array(count*4);
    const bio=this.bio=new Float32Array(count*4);
    const tags=a.subarray(24,24+count*6);
    const lo=a.subarray(24+count*6),hi=lo.subarray(count*frames*3);
    const step=count*stride;
    const n=V(),u=V(),w=V(),axis=V(),guide=V(),v=V();
    const q=Q(),turn=Q(),prev=Q(),b=new Matrix4();
    for(let i=0;i<count;i++){
      const base=i*stride;
      const length=tags[i]/(255*1.82),tint=tags[i+2*count]/255;
      const bias=tags[i+3*count]/127.5-1;
      const scale=tags[i+4*count]/255+.5;
      let phase=tags[i+count]/255*TAU,speed=0;
      bio[i*4]=length;
      bio[i*4+1]=tint;
      bio[i*4+2]=bias;
      bio[i*4+3]=scale;
      for(let k=0;k<3;k++){
        let p=0,dp=0,a=i*frames*3+k;
        for(let j=0,o=base+k;j<frames;j++,o+=step,a+=3){
          const delta=lo[a]|hi[a]<<8;
          if(j===1)dp=0;
          dp+=(delta>>>1)^-(delta&1);
          p+=dp;
          track[o]=p*h;
        }
      }
      for(let j=0,o=base;j<frames;j++,o+=step){
        const left=j===0?o:o-step,right=j+1===frames?o:o+step;
        const s=j===0?1:j+1===frames?0:.353;
        v.set((track[o]-track[left])*(1-s)+(track[right]-track[o])*s,
          (track[o+1]-track[left+1])*(1-s)+(track[right+1]-track[o+1])*s,
          (track[o+2]-track[left+2])*(1-s)+(track[right+2]-track[o+2])*s);
        const travel=v.length()*rate;
        speed=mix(speed,travel,j?.512:1);
        v.multiplyScalar(rate/max(.000001,travel));
        let bend=0;
        if(!j){
          n.copy(v);
          if(n.lengthSq()<=.01)n.set(1,0,0);
          w.crossVectors(n,abs(n.y)>.987?Z:Y).normalize();
          u.crossVectors(w,n);
        }else if(travel>.041){
          // Transport first. Gradually re-establish an upright posture
          // with a bank into the turn proportional to lateral acceleration.
          axis.crossVectors(n,v);
          const angle=Math.atan2(axis.length(),n.dot(v));
          if(angle>.00001){
            axis.normalize();
            const yaw=min(angle*.918,8.975/rate)*cubic(.047,.297,travel);
            const curve=clamp(v.dot(w)*rate*.207,-1,1);
            bend=curve;
            turn.setFromAxisAngle(axis,yaw);
            n.applyQuaternion(turn);
            u.applyQuaternion(turn);
          }
          w.crossVectors(n,u).normalize();
          u.crossVectors(w,n);
          guide.set(0,1,0).addScaledVector(w,bend*.513+.081*bias);
          const g=guide.dot(w),r=guide.dot(u);
          const roll=clamp(Math.atan2(g,r),-.631,.631)*.42*min(1,sqrt(g*g+r*r)*2);
          u.multiplyScalar(cos(roll)).addScaledVector(w,sin(roll)).normalize();
          w.crossVectors(n,u);
        }
        q.setFromRotationMatrix(b.makeBasis(n,u,w));
        if(j&&q.dot(prev)<0)q.set(-q.x,-q.y,-q.z,-q.w);
        q.toArray(track,o+3);prev.copy(q);
        const drive=cubic(.294,3.461,speed);
        const hz=(2.211+.269*scale+drive*1.771)*(.89+.11*.321/length);
        phase+=TAU*hz/rate;
        track[o+7]=phase;
        track[o+8]=clamp(.323+drive*.583+abs(bend)*.207+.136*bias,.189,1.091);
        track[o+9]=bend;
      }
    }
  }
  interval(t){
    const {frames}=this;
    const u=clamp((t-this.t0)*this.rate,0,frames-1);
    const j=min(floor(u),frames-2),s=u-j,q=1-s;
    const A=-.5*s*q*q, D=-.5*s*s*q, C=s*s*(3-2*s)-A, B=1-A-C-D;
    return {j,s,A,B,C,D};
  }
  // Same Catmull-Rom track as the visible pass. Keep the original ID
  // across frustum and mesh-level changes at the edge of the exposure.
  atClose(t,sets){
    const {track:p,bio:b,origin,frames,count}=this,step=count*stride;
    const {j,s,A,B,C,D}=this.interval(t);
    const left=max(0,j-1)*step,base=j*step,right=(j+1)*step,last=min(frames-1,j+2)*step;
    const sample=k=>p[left+k]*A+p[base+k]*B+p[right+k]*C+p[last+k]*D;
    for(const set of sets){
      const {ids,points,rotations,gestures}=set;
      for(let i=0;i<set.count;i++){
        const id=ids[i],k=id*stride,l=id*4;
        if(id<0){set.same(i);continue;}
        points.setXYZW(i,sample(k)+origin.x,sample(k+1)+origin.y,sample(k+2)+origin.z,b[l]);
        const x=sample(k+3),y=sample(k+4),z=sample(k+5),w=sample(k+6);
        const r=1/sqrt(x*x+y*y+z*z+w*w);
        rotations.setXYZW(i,x*r,y*r,z*r,w*r);
        gestures.setXYZW(i,sample(k+7),mix(p[base+k+8],p[right+k+8],s),
          mix(p[base+k+9],p[right+k+9],s),b[l+1]);
      }
    }
  }
  swim(group,t){
    const {track:p,bio:b,frames,count}=this,step=count*stride;
    const {j,s,A,B,C,D}=this.interval(t);
    const deep=this.deep,pt=this.p,origin=this.origin;
    deep.begin(group.stage.u.uSun.value);
    let a=max(0,j-1)*step,c=(j+1)*step,d=min(frames-1,j+2)*step;
    let o=j*step;
    for(let i=0;i<count*4;i+=4,a+=stride,o+=stride,c+=stride,d+=stride){
      const x=p[a]*A+p[o]*B+p[c]*C+p[d]*D;
      const y=p[a+1]*A+p[o+1]*B+p[c+1]*C+p[d+1]*D;
      const z=p[a+2]*A+p[o+2]*B+p[c+2]*C+p[d+2]*D;
      pt[i]=x;pt[i+1]=y;pt[i+2]=z;
      deep.deposit(i,x,y,z,b[i]);
    }
    deep.sum();
    a=max(0,j-1)*step;c=(j+1)*step;d=min(frames-1,j+2)*step;o=j*step;
    for(let i=0;i<count*4;i+=4,a+=stride,o+=stride,c+=stride,d+=stride){
      const x=pt[i]+origin.x,y=pt[i+1]+origin.y,z=pt[i+2]+origin.z;
      const school=group.pick(x,y,z,b[i]);
      if(!school)continue;
      let rx=p[a+3]*A+p[o+3]*B+p[c+3]*C+p[d+3]*D;
      let ry=p[a+4]*A+p[o+4]*B+p[c+4]*C+p[d+4]*D;
      let rz=p[a+5]*A+p[o+5]*B+p[c+5]*C+p[d+5]*D;
      let rw=p[a+6]*A+p[o+6]*B+p[c+6]*C+p[d+6]*D;
      const inv=1/sqrt(rx*rx+ry*ry+rz*rz+rw*rw);
      const phase=p[a+7]*A+p[o+7]*B+p[c+7]*C+p[d+7]*D;
      const drive=mix(p[o+8],p[c+8],s);
      const turn=mix(p[o+9],p[c+9],s);
      school.write(x,y,z,b[i],rx*inv,ry*inv,rz*inv,rw*inv,phase,drive,turn,b[i+1],b[i+2],b[i+3],deep.shade(i),i/4);
    }
  }
}
