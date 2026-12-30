// Bind-space anchors shared by the rig, cameras and local lights.
import {V, X,Y,Z} from '../core/motion.js';
import {backJoint} from './skeleton.js';
import {hidePoint,eyeU,eyeV} from './anatomy.js';
export const eyeCenter=hidePoint(eyeU,eyeV);
export const globeCenter=eyeCenter.clone().add(V(0,0,-.021));
export const cornea=globeCenter.clone().add(V(0,0,.246));
export const pupil=globeCenter.clone().add(V(0,0,.194));
export const anchor=backJoint(eyeU);

export function socket(whale){
  const c=whale.point(cornea,anchor);
  const x=whale.normal(X,anchor);
  const y=whale.normal(Y,anchor);
  const z=whale.normal(Z,anchor);
  function at(a=0,b=0,d=0){
    return c.clone().addScaledVector(x,a).addScaledVector(y,b).addScaledVector(z,d);
  }
  return {c,x,y,z,at};
}
