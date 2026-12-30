import {DataTexture,RGBAFormat,FloatType,NearestFilter,Matrix4} from 'three';
import {V,X,Y,Z,Q,rotate,PI,TAU,sin,cos,abs,cubic,clamp,mix} from '../../core/motion.js';
import {attribute} from '../../core/geometry.js';
import {primaries,tract} from './plumage.js';

const neck=1,levels=19;
const wing=neck+levels+1,stations=94;
const tail=wing+2*(stations+1),rectrices=27;
const count=tail+2*(rectrices+1)+1;
const right=(base,n,side)=>base+(side>0?n+1:0);
const hinge=.012,span=.724;
const fulcrum=V(.091,.003,0);
export const distal=V(primaries[9][3],primaries[9][5],-primaries[9][2]);

export function address(p,kind,side){
  if(kind>=tract.foil&&kind<=tract.lining)return right(wing,stations,side)+stations*clamp((abs(p.z)-hinge)/span);
  if(kind===tract.tail)return right(tail,rectrices,side)+rectrices*clamp((-.127-p.x)/.314);
  if(kind===tract.body||kind>=tract.iris&&kind<=tract.nostril){
    return neck+levels*clamp((p.x-.046)/.113);
  }
  return 0;
}
export function bindPlumes(g){
  const {position:p,aFeather:t}=g.attributes;
  const indices=new Float32Array(p.count);
  const a=V();
  for(let i=0;i<p.count;i++)indices[i]=address(a.fromBufferAttribute(p,i),t.getX(i),t.getY(i));
  return attribute(g,'aStation',indices,1);
}

// Integrate the span direction. Each station is placed one chord of
// arc length farther from the shoulder instead of stretching the vane
// between a few target angles. The fingertip and the bead share this map.
const a=V(),b=V(),q=Q(),j=Q(),k=Q(),old=Q(),along=V(),pos=V();
function set(frame,origin,world,q){
  frame.makeRotationFromQuaternion(q).setPosition(a.copy(origin).applyQuaternion(q).negate().add(world));
}
export function extend(mats,w,side){
  const stretch=right(wing,stations,side);
  let phase=w.phase+side*.073*w.bank+(side>0?w.lag??0:0);
  const effort=w.stroke;
  const rise=w.trim??0;
  const control=side<0?w.left??0:w.right??0;
  const streak=w.reach??0;
  const flap=w.turn??0;
  const up=cubic(-.29,.64,cos(phase-.24));
  const down=1.-up;
  const angle=.103*side*w.bank;
  const ds=span/stations;
  along.set(0,0,side*ds*.5);
  pos.set(0,0,side*hinge);
  for(let i=0;i<=stations;i++){
    const u=i/stations;
    const root=cubic(.083,.315,u),wrist=cubic(.295,.548,u),fan=cubic(.504,.977,u);
    const delay=.036+.331*root+.364*wrist+.294*fan;
    const wave=sin(phase-delay);
    const amplitude=.717+.101*root+.149*wrist+.093*fan;
    const camber=.213-.067*root-.184*wrist-.151*fan;
    const accent=effort*(amplitude*wave-up*(.096*wrist+.132*fan));
    const bank=angle*(.37+.611*root)+side*flap*(.127+.873*u);
    const pitch=camber+accent+rise+bank+control*(.81+.188*u)+
      (w.feather??0)*fan+.024*sin(phase*1.46-2.97*u)*fan;
    const sweep=streak*(.3+.66*u)+effort*up*(-.157+.212*root-.244*wrist-.25*fan);
    const twist=effort*cos(phase-.627)*(-.054+.282*u)+.043*rise+.0091*fan*wave;
    q.setFromAxisAngle(X,-side*pitch).multiply(j.setFromAxisAngle(Y,side*sweep))
      .multiply(k.setFromAxisAngle(Z,twist));
    if(i){
      pos.add(b.copy(along).applyQuaternion(old));
      pos.add(b.copy(along).applyQuaternion(q));
    }
    old.copy(q);
    b.set(0,0,side*(hinge+ds*i));
    set(mats[stretch+i],b,pos,q);
  }
}
function train(mats,w,side){
  const base=right(tail,rectrices,side);
  const fan=w.fan??0;
  for(let i=0;i<=rectrices;i++){
    const u=i/rectrices;
    const h=cubic(.0,.431,u);
    const theta=.058*w.stroke*sin(w.phase-.62-u*1.4)+.09*w.trim+(w.tail??0);
    const yaw=side*fan+(.173*w.bank+.056*(w.turn??0))*u;
    q.setFromAxisAngle(X,-.274*w.bank*h).multiply(j.setFromAxisAngle(Y,yaw*h)).multiply(k.setFromAxisAngle(Z,-h*theta));
    b.set(-.127,0,side*.014);
    set(mats[base+i],b,b,q);
  }
}
function turn(mats,w){
  const pitch=w.nod??0,yaw=w.glance??0;
  const cant=-.811*w.bank+(w.cant??0);
  for(let i=0;i<=levels;i++){
    const h=cubic(0,1,i/levels);
    q.setFromAxisAngle(X,h*cant).multiply(j.setFromAxisAngle(Y,h*yaw)).multiply(k.setFromAxisAngle(Z,h*pitch));
    set(mats[neck+i],fulcrum,fulcrum,q);
  }
}

export class WingRig{
  constructor(){
    this.matrices=Array.from({length:count},()=>new Matrix4());
    this.data=new Float32Array(count*16);
    this.tex=new DataTexture(this.data,4,count,RGBAFormat,FloatType);
    this.tex.minFilter=this.tex.magFilter=NearestFilter;
    this.tex.generateMipmaps=false;
    this.tex.needsUpdate=true;
  }
  pose(w,onlyLeft=false){
    extend(this.matrices,w,-1);
    if(onlyLeft)return this;
    extend(this.matrices,w,1);
    train(this.matrices,w,-1);train(this.matrices,w,1);
    turn(this.matrices,w);
    for(let i=0;i<count;i++)this.matrices[i].toArray(this.data,16*i);
    this.tex.needsUpdate=true;
    return this;
  }
  local(p,joint,out=V()){
    const i=Math.floor(joint);
    a.copy(p).applyMatrix4(this.matrices[i]);
    b.copy(p).applyMatrix4(this.matrices[i+1]);
    return out.copy(a).lerp(b,joint-i);
  }
  world(w,p,joint,out=V()){
    return this.local(p,joint,out).multiplyScalar(w.size).applyQuaternion(w.rotation).add(w.position);
  }
}

const pickUp=new WingRig();
const lead=address(distal,tract.primary,-1);
export function wingTip(w,out=V()){
  return pickUp.pose(w,true).world(w,distal,lead,out);
}
