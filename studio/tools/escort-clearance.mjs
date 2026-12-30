import './geometry-hook.mjs';
import {writeFileSync} from 'node:fs';
import {Box3,Matrix4,Scene} from 'three';
import {V,Q,clamp} from '../src/core/motion.js';
import {surfaceOf,canal} from './narrows.mjs';
import {gate} from './migration.mjs';
import {hidePoint,eyeU,eyeV} from '../src/creatures/anatomy.js';
import {backJoint} from '../src/creatures/skeleton.js';
const {timeline}=await import('../src/shots/timeline.js');
const {Whale}=await import('../src/creatures/whale.js');
const {Formation}=await import('../src/creatures/current.js');
const {default:compressed}=await import('../src/assets/escort.bin');
const calibration=V(48,12,0);
function audit(fps=48,path=null,detail=.267){
  const fish=new Formation(compressed,calibration);
  const reef=canal(new Box3(V(31,3,-19),V(61,24,17)));
  const whale=new Whale({scene:new Scene(),u:{}},null,detail);
  const body=whale.body.geometry;
  const {position:p,rig:r,normal:n,uv}=body.attributes;
  const moving=body.clone();
  const world=moving.attributes.position;
  const mark=V(),q=Q(),v=V(),d=V(),u=V(),a=V();
  const orbitBind=hidePoint(eyeU,eyeV),orbitBone=backJoint(eyeU);
  const blocked=new Set(),ground=new Set(),eye=new Set();
  const result={checks:0,visible:0,whale:[999],land:[999],orbit:[999],lens:[999],camera:[999]};
  let f,orbit,focus,cast,index,visible,top,surface,time;
  const update=(id,gap,i)=>{if(gap<result[id][0])result[id]=[gap,+time.toFixed(5),i];};
  const output={write(x,y,z,l,rx,ry,rz,rw){
    // A central cylinder and two ends, with clearance for caudal flexion.
    u.set(1,0,0).applyQuaternion(q.set(rx,ry,rz,rw));
    result.checks++;
    if(visible)result.visible++;
    for(let k=-1;k<=1;k++){
      a.set(x,y,z).addScaledVector(u,l*.34*k);
      const radius=l*(k<0?.176:.153);
      let sep=Math.sqrt(surface.query(a,surface.root,1))-radius;
      update('whale',sep,index);
      if(sep<.011)blocked.add(index);
      const m={d:.38};reef.nearest(a,m);
      if(m.d<.38)update('land',m.d-radius,index);
      if(m.d-radius<.029)ground.add(index);
      d.copy(a).sub(f.eye);
      update('camera',d.length()-radius,index);
      const alpha=d.dot(cast);
      if(alpha<0||alpha>focus||time<63.254)continue;
      const gap=d.addScaledVector(cast,-alpha).length()-radius-.143*alpha/focus;
      if(gap<0)eye.add(index);
      update('orbit',gap,index);
    }
  }};
  const sample={
    stage:{u:{uSun:{value:V()}}},
    pick(x,y,z,l){
      index++;
      const [u,v,d,h]=gate(f,mark.set(x,y,z));
      const edge=l/Math.max(.01,h);
      visible=d>0&&u>-.33*edge&&u<1+.33*edge&&v>-.56*edge&&v<1+.56*edge;
      return output;
    }
  };
  const base=V(),up=V();
  for(let j=0;j<(66.89-61.229)*fps;j++){
    time=61.229+j/fps;
    f=timeline(time);whale.update(f);
    if(f.track)f.track(f,{whale});
    orbit=whale.point(orbitBind,orbitBone);
    cast=orbit.clone().sub(f.eye);focus=cast.length();cast.normalize();
    sample.stage.u.uSun.value.copy(f.sun);
    for(let i=0;i<p.count;i++){
      base.fromBufferAttribute(p,i);
      whale.point(base,r.getX(i),v);
      world.setXYZ(i,v.x,v.y,v.z);
    }
    surface=surfaceOf(moving,new Matrix4());
    update('lens',Math.sqrt(surface.query(f.eye)),0);
    index=-1;
    fish.swim(sample,f.time);
  }
  console.log(result);
  const excluded=[...new Set([...blocked,...ground,...eye])].sort((a,b)=>a-b);
  console.log('skin',blocked.size,'reefs',ground.size,'eye',eye.size,'total',excluded.length,'first',excluded.slice(0,20));
  if(path)writeFileSync(path,JSON.stringify({result,excluded,ground:[...ground],blocked:[...blocked],eye:[...eye]},null,2));
}
if(import.meta.main)audit(Number(process.argv[2]||48),process.argv[3],Number(process.argv[4]||.267));
