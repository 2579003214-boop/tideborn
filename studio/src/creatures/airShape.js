import {V,Q,X,Y,Z,rotate,ease,cubic,sin,cos} from '../core/motion.js';
import {posture} from './skeleton.js';

// A phantom spine, shared between the flight planner and the grains of
// light that travel with the flock. The animal's last roll takes place here.
export function airShape(ghost,s,w){
  const round=ease(3.73,7.35,s);
  const rotation=rotate(Y,-.401-.171*round).multiply(rotate(Z,.204+.081*round))
    .multiply(rotate(X,-.967+.36*round));
  const arch=-.046-.191*sin(1.627*(s-3.023));
  ghost.solve(posture(s,{...w,drive:.633,turn:-.027-.386*round,curl:arch,rise:0,phase:1.1+1.698*s,
    flap:0,starboard:.016+.129*sin(2.85*s),port:.133,reach:.23,
    sweep:.323+.067*cos(s*2.788),spread:.007,fold:.48,bank:.082,head:.064}));
  return {rotation,scale:1.+.291*cubic(1.646,4.511,s),gather:ease(1.41,4.412,s)};
}
