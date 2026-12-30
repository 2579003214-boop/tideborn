import {V,V4,PI,TAU,DEG,cos,sin,cubic,mix,ease,gauss,bump,clamp} from '../core/motion.js';
import {openSky,azimuth} from './dawn.js';
import {physicalTime} from './flight.js';

// One atmosphere above and below the waves. The clock slows with the breach.
// The apparent sun under the surface is refracted towards the zenith.
export const airClock=t=>4.71+(t<73?-2.25+.579*(t-73):physicalTime(t));
export function eclipse(f,t=f.time){
  const reveal=ease(81.36,94.919,t);
  const opening=ease(87.93,98.63,t);
  const late=cubic(66.89,79.213,t);
  openSky(f,.672+.296*opening);
  f.clock=airClock(t);
  const a=f.air;
  const warm=V(.77,.174,.182);
  a.luminous.set(7.137+1.21*reveal,.026*(1.-late),.936,0.);
  a.eclipse.set(.013+.006*(1.-late),.032+.116*(1.-late)+opening*2.344,.958-.07*opening,1.14);
  a.aureole.set(.383,.164,.127).lerp(warm,.392*opening);
  a.key.set(1.168,.413,.282).lerp(V(1.414,.48,.226),opening);
  a.cirrus.set(.393,.641,0,1);
  a.bearing=.182;
  f.sun=azimuth(.187,.173+.021*late+.093*reveal);
  f.sunSize=.121-.016*opening;
  f.contrast=1.066;
  f.exposure=.54;
  return f;
}
export function refracted(S){
  const x=S.x/1.333,z=S.z/1.333;
  return V(x,Math.sqrt(1-x*x-z*z),z);
}
export function inlet(t){
  const swell=cubic(74.016,78.25,t);
  return {
    strength:V(.853,.741,.622).lerp(V(.589,.496,.529),swell),
    chop:V(1.11,1.091,.881),large:mix(.164,.105,swell),time:airClock(t)+11.233
  };
}
