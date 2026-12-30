import {Mesh} from 'three';
import {V,rotate,X,Y,Z,cos,sin,cubic,curve} from '../core/motion.js';
import {material,uniforms} from '../core/gpu.js';
import {Skeleton,posture} from './skeleton.js';
import {whaleMesh} from './whaleMesh.js';
import skinning from './skinning.glsl';
import bodyVS from './whale.vert.glsl';
import bodyFS from './companions.glsl';

// In the next sound, a mother and calf turn on a different current.
// High frequency, shallow strokes let the smaller animal keep pace.
const cow=curve([
  [54.321,-1.784,22.82,-20.651,.103,.291,-.131,.067,-.127,.61],
  [55.978,2.491,23.411,-21.873,.143,.284,-.037,.028,-.194,.794],
  [57.843,6.853,24.278,-23.477,.241,.436,.228,-.173,-.031,.917],
  [59.713,11.16,25.87,-25.881,.376,.582,.39,-.204,.186,.894],
  [61.614,14.602,28.043,-28.731,.533,.596,.223,-.137,.093,.741]
]);
const calf=curve([
  [54.369,-8.024,20.261,-16.45,-.039,.214,.184,-.172,.034,.873],
  [55.38,-5.073,20.517,-17.127,.131,.261,.112,-.097,-.221,1.013],
  [56.42,-2.131,21.074,-17.931,.321,.294,-.213,.214,-.117,.971],
  [57.936,1.973,22.031,-18.69,.221,.144,-.461,.327,.256,.716],
  [59.318,5.451,22.818,-19.244,.092,.252,-.143,.17,.151,.823],
  [61.519,10.793,23.14,-21.362,.136,.561,.316,-.327,-.132,1.114]
]);
export function accompanying(t,index){
  const [x,y,z,pitch,yaw,roll,turn,spread,drive]=(index?calf:cow)(t);
  const phase=index?1.39+(t-55.419)*2.668:2.782+(t-55.497)*1.291;
  const p=V(x,y,z);
  if(index)p.add(V(1.971,-3.071-.672*cubic(55.891,58.712,t),4.483));
  else p.add(V(1.863,-.576,4.461));
  return {position:p,phase,pitch:pitch+(index?.021:.084),yaw,roll,drive,turn,spread,
    scale:index?.391:.786,
    sweep:index?.159+.136*sin(phase*.67):.114+.072*sin(phase*.81),
    reach:.09,bank:-.66*roll,curl:.071*cos(phase),head:.024*sin(phase+.23),
    flap:.176*sin(phase-.737),balance:.112*sin(phase*.53),impulse:.103};
}
export class Companions{
  constructor(stage){
    const geo=whaleMesh(.165);
    this.pair=[0,1].map(i=>{
      const rig=new Skeleton();
      const u={...stage.u,...uniforms({uSkeleton:rig.texture,uBreath:0,uFlock:1,uYounger:i})};
      const body=new Mesh(geo,material('Strait • distant voices',skinning+'\n'+bodyVS,bodyFS,u));
      body.frustumCulled=false;
      body.visible=false;body.name=i?'Calf':'Cow';
      stage.scene.add(body);
      return {body,rig,u};
    });
  }
  update(f){
    for(let i=0;i<this.pair.length;i++){
      const {body,rig,u}=this.pair[i];
      if(!(body.visible=(f.companions??0)>.001))continue;
      const w=accompanying(f.time,i);
      rig.solve(posture(f.clock,w));
      u.uFlock.value=f.companions;
      body.position.copy(w.position);
      body.scale.setScalar(w.scale);
      body.quaternion.copy(rotate(Y,w.yaw)).multiply(rotate(Z,w.pitch)).multiply(rotate(X,w.roll));
    }
  }
}
