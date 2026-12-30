import {V,V2,V4,PI,TAU,DEG,sin,cos,clamp,mix,cubic,ease,curve} from './motion.js';

export const DURATION=116;
export function frame(time=0){
  return {
    time,clock:time,shot:'deep',cut:0,local:time,
    eye:V(7.3,-3.48,16.5),at:V(-.76,.12,0),up:V(0,1,0),roll:.054,
    fov:35,near:.045,far:460,shiftX:0,shiftY:0,focus:null,aperture:.0022,circle:.023,soft:1,
    under:1,beams:.50,flow:1,region:1,surface:35,dawn:0,pulse:0,
    sun:V(-.26,.493,-.818),sunSize:.154,key:V(.47,1.50,1.86),ambient:V(.015,.044,.075),
    deep:V(.00013,.00065,.002),horizon:V(.001,.014,.035),veil:V(.028,.172,.21),
    haze:V(.048,.023,.017),
    ember:V4(0,0,0,.09),power:0,seed:null,
    exposure:.705,brightness:1,bloom:.31,diffuse:.06,streak:.038,threshold:.15,
    fringe:.00058,distort:.008,grain:.017,saturation:1.07,contrast:1.027,tint:V(1,1,1),lift:V(0,0,0),
    fade:1,flash:0,vignette:.31,
    whale:null,companions:null,fish:null,bubbles:null,plankton:null,reef:null,sea:null,
    shadowAt:V(-1.5,0,0),shadowWidth:23,shadow:true,
    debug:null,overlay:0,title:0,
  };
}
