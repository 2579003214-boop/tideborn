import {V,V4,Y,PI,TAU,DEG,sin,cos,curve,cubic,ease,mix,bump,gauss} from '../core/motion.js';
import {DIVE} from './impact.js';
import {azimuth} from './dawn.js';

export const GARDEN=22.70;
const soundings=curve([
  // Time from the split surface, world position and scale of the luminous heart.
  [-1.38,-.084,1.472,.123,.014],[-.714,.004,.256,.006,.019],
  [-.425,.010,-.147,.003,.021],[-.208,.022,-.481,-.006,.022],
  [0,.031,-.813,-.019,.023],[.287,-.016,-1.319,-.061,.025],
  [.73,-.118,-2.168,-.157,.029],[1.312,-.044,-3.276,-.324,.034],
  [1.946,.333,-4.57,-.563,.042],[2.62,.665,-5.966,-1.147,.047],
  [3.315,.568,-7.516,-2.36,.052],[4.32,-.21,-9.93,-3.71,.056],
  [4.98,-.743,-11.47,-4.29,.058]
]);
export function fathom(t) {
  const [x,y,z,r]=soundings(t-DIVE);
  const p=V(x,y,z);p.w=r;
  return p;
}
const descent=curve([
  // Camera, azimuth of the frame, offsets in the film plane, lens, roll, aperture
  [0,.002,-.038,.008, 3.1, .0,.0,60.41,-.129,.0124],
  [.146,.008,-.249,.007, 3.185,.004,-.011,60.28,-.085,.0093],
  [.286,.013,-.45,-.012, 3.254,.003,-.019,60.09,-.041,.0068],
  [.457,.055,-.664,-.064, 3.359,-.021,-.021,60.31,.013,.0061],
  [.803,.287,-1.125,-.723, 3.628,-.127,.013,59.43,.118,.0048],
  [1.256,1.163,-2.691,-2.267, 3.653,-.197,.093,56.64,.241,.0045],
  [1.751,1.946,-5.46,-2.898, 3.731,-.016,.229,52.87,.253,.0049],
  [2.214,2.372,-8.037,-2.918, 3.823,.312,.48,48.64,.185,.0058],
  [2.813,3.298,-10.979,-3.345, 4.036,.632,.792,43.6,.093,.0071],
  [3.432,4.712,-13.272,-4.054, 4.272,.793,1.18,41.72,-.028,.0084],
  [4.048,6.728,-14.806,-4.724, 4.486,.38,1.451,40.15,-.124,.0101],
  [4.362,7.67,-15.361,-5.035, 4.63,.098,1.453,39.52,-.143,.0102]
]);
export function plunge(f,s) {
  f.shot='plunge';f.cut=DIVE;f.local=s;
  f.clock=2.16+s*.91;
  const p=fathom(f.time);
  const [x,y,z,az,dx,dy,lens,roll,aperture]=descent(s);
  // Thread the gap between two pockets of entrained air.
  const drift=bump(.11,.239,.575,.751,s)*gauss(s,.445035,.157664);
  f.eye=V(x-.044388*drift,y,z-.073444*drift);
  if(s<0){
    // Virtual incident pupil seen through the rising tip of the jet.
    f.eye.y-=s*1.463;
    f.eye.z-=s*.052;
    f.eye.x+=s*.034;
  }
  const forward=p.clone().sub(f.eye).normalize();
  const right=V().crossVectors(azimuth(az,0),Y).normalize();
  f.up=V().crossVectors(right,forward).normalize();
  right.crossVectors(forward,f.up).normalize();
  f.at=p.clone().addScaledVector(right,dx).addScaledVector(f.up,dy);
  f.fov=lens+2.143*cubic(.666,0,s);
  f.focus=mix(.282,f.eye.distanceTo(p),ease(.0,.472,s));
  f.near=.0033+.012*ease(.41,1.46,s);
  f.far=148;
  f.roll=roll;
  f.aperture=mix(aperture*mix(.291,.816,cubic(-.017,.64,s)),.00216,ease(.77,2.04,s));
  f.circle=.036;
  f.surface=0;
  f.shadow=false;
  const dive=cubic(.38,2.772,s);
  const rise=cubic(.384,1.773,s);
  f.sun=V(-.242,.919,.313).normalize();
  if(s>.76)f.window={
    time:13.442+s*.637,strength:V(1.29,1.117,.69),chop:V(.866,.799,.517),
    large:.149,ring:V4(.03,-.02,s*.83,.049),light:V4(1.13,1.579,1.71,.113)
  };
  f.key.set(.39,1.537,2.123);
  f.horizon.set(.002,.017,.05);
  f.veil.set(.029,.19,.301);
  f.ambient.set(.027,.103,.158);
  f.haze.set(.157,.071,.054);
  f.deep.set(.00015,.0015,.0044);
  f.beams=.66+.223*ease(.05,1.57,s);
  f.exposure=.768-.091*dive;
  f.bloom=.351;
  f.threshold=.267;
  f.vignette=.421+.134*dive;
  f.contrast=1.024+.08*rise;
  f.region=1+.903*rise;
  f.fringe=.00091;
  f.distort=.018;
  f.ember.set(p.x,p.y,p.z,p.w*(1+.524*dive));
  f.power=p.w*p.w*(41+57*dive);
  f.seed={path:fathom,light:2.41+4.17*dive,halo:1.51+1.442*dive,span:1.02+.641*dive,curl:.145+.462*dive,
    sparks:.433+.77*dive,width:.598+.347*dive,size:.65+.331*dive,lift:.87,rate:.76,shell:1,tail:.343+.532*cubic(.031,.927,s)};
  f.optical=V4(.196+.179*dive,.0,-.023,.16);
  f.bubbles={time:s,volume:1.191,light:.742+rise*.584};
  f.plankton={scale:.377,drift:.41,density:.96,
    size:1.046+1.137*rise,warm:.136,light:1.19+1.13*rise,focus:.74,shutter:.527};
  return f;
}
