// A common geometric observation of the live skeleton. No camera data.
import {V,Q,X,Y,Z,rotate,clamp,mix,PI,TAU,DEG} from '../../src/core/motion.js';
import {Skeleton,posture,backJoint,wingJoint,tailJoint} from '../../src/creatures/skeleton.js';
import {hidePoint,wingPoint,flukePoint,dorsalPoint,Xat,Uat,section} from '../../src/creatures/anatomy.js';
import {journey,WATERLINE,OPEN} from '../../src/shots/currentRider.js';

export function sampler(){
  const rig=new Skeleton();
  let pose;
  function set(t){
    pose=journey(t);
    rig.solve(posture(t,pose));
    if(!pose.rotation)pose.rotation=rotate(Y,pose.yaw).multiply(rotate(Z,pose.pitch)).multiply(rotate(X,pose.roll));
    return pose;
  }
  function point(p,u,out=V()){
    return rig.point(p,u,out).applyQuaternion(pose.rotation).add(pose.position);
  }
  function normal(p,u,out=V()){
    return rig.normal(p,u,out).applyQuaternion(pose.rotation);
  }
  function sectionOf(shape,bone,u,side=1){
    const p=shape(u,.5,side),b=bone(u,side);
    return {
      edge:point(p,b),lead:point(shape(u,0,side),b),
      normal:normal(Y,b),span:normal(Z,b).multiplyScalar(side),
      aft:normal(X,b).negate()
    };
  }
  function station(i){
    const side=i%2===0?-1:1;
    if(i===6){
      const p=dorsalPoint(.928,.333),u=backJoint(Uat(p.x));
      return {edge:point(p,u),lead:point(dorsalPoint(.83,0),u),normal:normal(Z,u),span:normal(Y,u),aft:normal(X,u).negate()};
    }
    return i<2?sectionOf(wingPoint,wingJoint,.981,side):
      i<4?sectionOf(flukePoint,tailJoint,.961,side):sectionOf(wingPoint,wingJoint,.573,side);
  }
  return {set,rig,point,normal,station,sectionOf};
}
