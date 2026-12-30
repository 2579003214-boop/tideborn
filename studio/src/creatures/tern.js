import {Mesh,DoubleSide,Matrix4,DynamicDrawUsage} from 'three';
import {V,V4,X,Y,Z,Q,TAU,sin,cos,cubic,clamp,mix,prng} from '../core/motion.js';
import {instances} from '../core/geometry.js';
import {material} from '../core/gpu.js';
import {reflects} from '../core/reflections.js';
import {ternMesh} from './ternShape.js';
import ternVS from './tern.vert.glsl';
import ternFS from './tern.frag.glsl';

const layout=['aBird','aFrame','aWingbeat','aRelease'];
class FlightGroup{
  constructor(stage,shader,level,count){
    const attributes=Object.fromEntries(layout.map(k=>[k,new Float32Array(count*4)]));
    const g=this.geometry=instances(ternMesh(level),count,attributes);
    for(const k of layout)g.attributes[k].setUsage(DynamicDrawUsage);
    g.instanceCount=0;
    const mesh=this.mesh=new Mesh(g,shader);
    mesh.name='Arctic terns';
    this.limit=count;
    this.ids=new Int32Array(count);
    this.size=0;
    mesh.visible=false;mesh.frustumCulled=false;
    reflects(mesh);
    stage.scene.add(mesh);
  }
  put(p,q,size,phase,stroke,trim,bank,light=0,dark=0,id=-1){
    if(this.size>=this.limit)return;
    const i=this.size++,a=this.geometry.attributes;
    this.ids[i]=id;
    a.aBird.setXYZW(i,p.x,p.y,p.z,size);
    a.aFrame.setXYZW(i,q.x,q.y,q.z,q.w);
    a.aWingbeat.setXYZW(i,phase,stroke,trim,bank);
    a.aRelease.setXYZW(i,light,1,dark,0);
  }
  commit(){
    const {mesh,geometry:g,size}=this;
    g.instanceCount=size;
    mesh.visible=size>0;
    if(size>0)for(const k of layout){
      const a=g.attributes[k];
      a.clearUpdateRanges();
      a.addUpdateRange(0,4*size);
      a.needsUpdate=true;
    }
    this.size=0;
  }
}
const pos=V(),heading=V(),right=V(),vertical=V(),frame=new Matrix4(),rot=Q(),twist=Q();
export function birdOrientation(v,roll,pitch=0,q=Q()){
  heading.copy(v);
  if(heading.lengthSq()<.000001)heading.set(1,0,0);
  heading.normalize();
  right.crossVectors(heading,Math.abs(heading.y)>.989?Z:Y).normalize();
  vertical.crossVectors(right,heading);
  frame.makeBasis(heading,vertical,right);
  q.setFromRotationMatrix(frame);
  if(pitch)q.multiply(twist.setFromAxisAngle(Z,pitch));
  return q.multiply(twist.setFromAxisAngle(X,roll));
}
function Vee(start,velocity,count,size,spread,rate,brightness,rng){
  const members=[];
  const current=rng(0,TAU),crossing=rng(0,TAU);
  for(let i=0;i<count;i++){
    const ahead=i===0?0:Math.ceil(i*.5);
    const side=(i%2===0?1:-1);
    const dx=-Math.sign(velocity[0])*spread*(ahead+rng(-.19,.23));
    const dz=side*(ahead*1.064+rng(-.147,.149))*spread;
    const dy=rng(-.496,.561)*spread+.131*dz;
    const offset=V(...start).add(V(dx,dy,dz));
    const v=V(...velocity).add(V(rng(-.106,.118),rng(-.147,.164),rng(-.123,.141)));
    members.push({
      i,offset,v,scale:size*rng(.819,1.16),wave:current-.337*ahead+side*.167+rng(-.116,.117),
      move:crossing-.31*ahead+rng(-.331,.337),period:rng(.831,1.31),
      phase:rng(0,TAU),hz:rate*rng(.911,1.091),light:brightness*rng(.57,1.07),side,
      rise:rng(.83,1.35),turn:rng(-.208,.194)
    });
  }
  return members;
}
function colonies(day){
  const rng=prng(day?199782:169763);
  const squad=(...data)=>Vee(...data,rng);
  if(day)return [
    ...squad([-15.6,17.06,-84.7],[8.21,1.42,2.41],13,1.53,3.48,1.7,.013),
    ...squad([-44.6,15.73,-183.7],[8.127,.51,5.36],15,1.334,4.69,1.976,.0),
    ...squad([24.7,9.74,-76.7],[5.184,-.469,2.7],7,1.12,2.34,2.021,.0),
    ...squad([-32.6,6.48,-70.3],[6.7,-.214,2.65],5,1.084,2.45,2.1,.0)
  ];
  return [
    ...squad([-19.4,6.931,-98.7],[4.36,.897,.65],7,1.021,2.76,1.46,.0),
    ...squad([59.6,19.031,-131.7],[-3.92,.483,-.941],5,1.14,3.91,1.62,.0),
    ...squad([-12.6,21.12,-213.7],[-3.04,.528,-.72],8,1.72,5.86,1.373,.0)
  ];
}
const night=colonies(false),morning=colonies(true);
export function travel(a,s,out=V()){
  const w=a.wave;
  const theta=.671*s+w;
  const t=a.move+.44*s;
  out.copy(a.offset).addScaledVector(a.v,s);
  out.x+=1.38*sin(t)+.416*cos(w+.226*s);
  out.z+=3.41*cos(theta*.637)+.911*cos(t*1.3);
  out.y+=a.rise*(.974*sin(theta)+.417*cos(t*1.78)+.131*sin(t*3.773));
  return out;
}
const prev=V(),next=V(),v=V();
export function cruise(f,group){
  const flock=f.terns;
  const s=flock.time??f.local;
  const day=flock.day;
  const rows=day?morning:night;
  for(const a of rows){
    travel(a,s,pos);
    v.subVectors(travel(a,s+.043,next),travel(a,s-.043,prev));
    const bank=.24*sin(.673*s+a.wave)+.132*cos(.943*s+a.turn+a.move)+a.turn;
    const beat=TAU*s*a.hz+a.phase;
    const flap=cubic(-.136,.551,sin(a.wave+.914*s*a.period)+.214*sin(a.phase+.419*s));
    const power=.037+.815*flap;
    const trim=.31+.416*cos(a.wave+.752*s);
    birdOrientation(v,bank,.029*power*sin(beat-.71)+.027,rot);
    const dark=clamp((day?.767:.702)+.072*a.turn);
    group.put(pos,rot,a.scale*(flock.scale??1),beat,power,trim,bank,a.light,dark);
  }
}
export const ternRoutes={night,morning};
export class Terns{
  constructor(stage){
    const shader=material('Sandwich tern • flight',ternVS,ternFS,stage.u,{side:DoubleSide});
    this.far=new FlightGroup(stage,shader,0,1512);
    this.near=new FlightGroup(stage,shader,1,171);
    this.hero=new FlightGroup(stage,shader,2,16);
  }
  update(f,release){
    if(f.terns){
      if(f.terns.release)release(f,this);
      else if(f.terns.compose)f.terns.compose(f,this);
      else cruise(f,this.near);
    }
    this.far.commit();this.near.commit();this.hero.commit();
  }
}
