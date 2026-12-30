import {Matrix4, DataTexture, RGBAFormat, FloatType, NearestFilter} from 'three';
import {PI, TAU, clamp, sin, cos, mix, gauss, cubic, bump, Q, V, X, Y, Z, rotate} from '../core/motion.js';
import {length, Uat, Xat, shoulder, tailU, part} from './anatomy.js';

export const N=80, W=24, F=12, root=30;
const port=N+1, starboard=port+W+1, leftTail=starboard+W+1, rightTail=leftTail+F+1;
export const jointCount=rightTail+F+2;
export const backJoint = u => clamp(u)*N;
export const wingJoint = (u,side) => (side>0?starboard:port)+clamp(u)*W;
export const tailJoint = (u,side) => (side>0?rightTail:leftTail)+clamp(u)*F;
export const pointJoint = (p,kind=part.hide,u=0,side=1) =>
  kind===part.wing ? wingJoint(u,side) :
  kind===part.tail ? tailJoint(u,side) : backJoint(Uat(p.x));

// A movement specification refers to an instant, not to the previous frame.
// All angles in radians. pitch is a rotation about the lateral (+Z) axis.
export function posture(time,p={}) {
  const phase=p.phase??time*1.30;
  const drive=p.drive??.82;
  return {
    phase, drive, turn:p.turn??0, curl:p.curl??0,
    bank:p.bank??0, reach:p.reach??0, spread:p.spread??0,
    head:p.head??0, balance:p.balance??0, rise:p.rise??0,
    sweep:p.sweep??0, air:p.air??0, trail:p.trail??0,
    flap:p.flap??0, fold:p.fold??0,
    impulse:p.impulse??0, port:p.port??0, starboard:p.starboard??0,
    ...p
  };
}

function spineAngle(u,pose,out) {
  const {phase,drive,turn,curl,bank,head,rise,trail,air,impulse}=pose;
  const h=cubic(.445,.28,u), t=cubic(.342,.905,u), s=cubic(.342,.89,u);
  // Head lags the rib cage slightly; the propulsive wave grows behind the ribs.
  const wave=phase-4.55*(u-.36);
  const kick=(.065*cubic(.35,.53,u)+.41*t*t)*drive;
  let pitch = h*(head+.026*drive*sin(phase+.34))
    + kick*(sin(wave)+.075*sin(2*wave+.75)) + t*curl
    + .155*rise*cubic(.4,.81,u) + .27*impulse*t*(1.7-.8*t);
  // The tail stock bends first; the flat blades feather in the opposite direction.
  pitch+=cubic(.825,.937,u)*(.54*drive*sin(wave-2.48)+trail);
  const yaw=turn*(u-.36)*1.15 + .067*s*drive*sin(phase*.52+(pose.swayPhase??0)-2.47*u);
  const roll=(.18*bank+.058*drive*sin(phase-1.1))*s;
  return out.setFromAxisAngle(Y,yaw).multiply(rotate(Z,pitch)).multiply(rotate(X,roll));
}
const one=V(1,1,1), no=V();
const tmp=V(),tmp2=V(),d=V(),rib=V(),q=Q(),a=Q(),m1=new Matrix4();
function setJoint(bone,ref,pos,rotation) {
  bone.q.copy(rotation);
  bone.offset.copy(ref).applyQuaternion(rotation).negate().add(pos);
  bone.matrix.compose(bone.offset,bone.q,one);
}
function alongBone(pos,ref,prev,bone,dir) {
  q.copy(prev.q).slerp(bone.q,.5);
  d.subVectors(ref,prev.ref).applyQuaternion(q);
  pos.copy(prev.pos).add(d);
  setJoint(bone,ref,pos,bone.q);
}
export class Skeleton {
  constructor(){
    this.bones=Array.from({length:jointCount},()=>({
      q:Q(), matrix:new Matrix4(), offset:V(), pos:V(), ref:V()
    }));
    this.data=new Float32Array(jointCount*16);
    this.texture=new DataTexture(this.data,4,jointCount,RGBAFormat,FloatType);
    this.texture.magFilter=NearestFilter;
    this.texture.minFilter=NearestFilter;
    this.texture.generateMipmaps=false;
    this.texture.unpackAlignment=1;
    for(let i=0;i<=N;i++){
      const u=i/N;
      this.bones[i].ref.set(Xat(u),.195*cubic(.57,.88,u),0);
    }
    for(const side of [-1,1]){
      for(let j=0;j<=W;j++){
        const u=j/W, b=this.bones[wingJoint(u,side)];
        // Shoulder and metacarpals follow the forward third of the blade.
        b.ref.set(.54-.63*u-1.79*u*u,-.401-.59*sin(PI*u),side*(1.05+4.37*u));
      }
      for(let j=0;j<=F;j++){
        const u=j/F;
        this.bones[tailJoint(u,side)].ref.set(Xat(tailU)-.09*u*u,.196,2.68*u*side);
      }
    }
  }
  solve(p) {
    const bones=this.bones;
    for(let i=0;i<=N;i++)spineAngle(i/N,p,bones[i].q);
    const base=bones[root];
    base.pos.copy(base.ref);
    setJoint(base,base.ref,base.pos,base.q);
    for(const dir of [-1,1]){
      for(let i=root+dir;i>=0&&i<=N;i+=dir){
        const b=bones[i];
        alongBone(b.pos,b.ref,bones[i-dir],b,dir);
      }
    }
    for(const side of [-1,1]){
      const offset=wingJoint(0,side), tailOffset=tailJoint(0,side);
      const pivot=backJoint(Uat(shoulder.x)), s=bones[Math.floor(pivot)];
      const lag=(side>0?-.064:.108)-p.turn*side*.19;
      const lift=side>0?p.starboard:p.port;
      const drive=p.drive*(1-.65*p.air);
      for(let j=0;j<=W;j++){
        const u=j/W,b=bones[offset+j];
        const reach=cubic(-.025,.155,u);
        const phase=p.phase*.545+(p.finPhase??0)-.55+lag-1.17*u;
        const liftAngle=p.spread+lift+p.flap*(1-.31*u)+side*(.31*p.bank+.23*p.balance)+
          drive*(.149*sin(phase)+.047*sin(p.phase-.5*u))+p.reach*.28+
          (p.air*.22+drive*.084)*u*u*sin(p.phase-1.9*u);
        const yawAngle=-p.sweep-.07*drive*cos(phase-.42)-p.fold*.44+p.turn*.128*side;
        const twist=(.224*drive*cos(phase-.31)+.34*p.reach+.48*p.fold-.33*p.air)*(.38+.62*u);
        b.q.copy(s.q).multiply(rotate(Y,side*yawAngle*reach))
          .multiply(rotate(X,-side*liftAngle*reach)).multiply(rotate(Z,twist*reach));
        if(j===0){
          this.point(b.ref,pivot,b.pos);
          setJoint(b,b.ref,b.pos,b.q);
        }else alongBone(b.pos,b.ref,bones[offset+j-1],b,side);
      }
      const parent=backJoint(tailU);
      const i0=Math.floor(parent);
      a.copy(bones[i0].q).slerp(bones[i0+1].q,parent-i0);
      for(let j=0;j<=F;j++){
        const u=j/F,b=bones[tailOffset+j];
        const force=sin(p.phase-3.62)+.28*sin(p.phase-1.15);
        const bend=(.17*p.drive*force+.3*p.air+p.fold*.2)*side*u;
        b.q.copy(a).multiply(rotate(X,-bend)).multiply(rotate(Z,-.092*p.drive*force*u*u));
        if(j===0){
          this.point(b.ref,parent,b.pos);
          setJoint(b,b.ref,b.pos,b.q);
        }else alongBone(b.pos,b.ref,bones[tailOffset+j-1],b,side);
      }
    }
    for(let i=0;i<jointCount;i++)bones[i].matrix.toArray(this.data,i*16);
    this.texture.needsUpdate=true;
    this.pose=p;
    return this;
  }
  point(p,joint,out=V()){
    const i=Math.floor(joint);
    tmp.copy(p).applyMatrix4(this.bones[i].matrix);
    tmp2.copy(p).applyMatrix4(this.bones[i+1].matrix);
    return out.copy(tmp).lerp(tmp2,joint-i);
  }
  normal(n,joint,out=V()){
    const i=Math.floor(joint);
    const b=this.bones;
    q.copy(b[i].q).slerp(b[i+1].q,joint-i);
    return out.copy(n).applyQuaternion(q);
  }
  // Same pectoral and caudal blends as living() on the GPU.
  skinPoint(p,index,out=V()){
    this.point(p,index,out);
    if(index>=port&&index<starboard+9){
      const s=((index-port)%(W+1))/W;
      if(s<.348)out.lerp(this.point(p,backJoint(Uat(p.x)),rib),1-cubic(.019,.348,s));
    }else if(index>=leftTail&&index<rightTail+4){
      const s=((index-leftTail)%(F+1))/F;
      if(s<.294)out.lerp(this.point(p,backJoint(Uat(p.x)),rib),1-cubic(.021,.294,s));
    }
    return out;
  }
  dispose(){this.texture.dispose();}
}
