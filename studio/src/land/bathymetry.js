import {V,PI,TAU,clamp,cubic,cos,sin,abs,max,min,sqrt,noise2,fBm,mix,gauss,prng} from '../core/motion.js';
import {grid,attribute} from '../core/geometry.js';

// An ancient submerged strait, seen first on the way down and again as the
// animal rises. Heights are metric. +Z is the entrance from the fish funnel.
export function sandHeight(x,z){
  const channel=x-3.59-2.39*sin(z*.258+1.61);
  const flank=cubic(1.6,8.6,abs(channel));
  const apron=cubic(4.44,10.481,z)*cubic(33.,22.,z);
  const wild=1.-gauss(x,-1,12.8)*gauss(z,0,8.7);
  const roll=sin(z*.413+x*.174)*.261+sin(.747*x+.571*z+1.41)*.118;
  const field=fBm(x*.135,z*.142,5,6487,.537)-.5;
  const relief=2.266*field*(.43+.63*wild);
  const ramp=.84*apron+1.249*flank*apron;
  const bowl=-1.347*gauss(x,-4.,7.7)*gauss(z,-4.,6.2);
  const silt=roll+relief+.42*sin(z*.137+x*.263);
  const ravine=1.987*gauss(x,21+sin(z*.123)*6.2,5.7);
  return -4.587+silt+ramp+bowl-ravine+1.267*cubic(13.,22.,-z);
}
export function sand(){
  const nx=283,nz=219;
  const a=new Uint8Array((nx+1)*(nz+1)*2);
  const g=grid(nx,nz,(p,u,v,i,j,k)=>{
    const d=u*2-1,e=v*2-1;
    const x=2.6+d*(23.46+39.6*d*d), z=5.2+e*(21.41+28.49*e*e);
    const h=sandHeight(x,z);
    p.set(x,h,z);
    a[k*2]=Math.round(255*clamp(.822+.176*(h+3.461)));
    a[k*2+1]=Math.round(255*clamp(.232+.736*noise2(x*.72,z*.683,168)));
  },true);
  attribute(g,'aWeathering',a,2,false,true);
  return g;
}

// Basalt stratum | x, z, height | lateral rotation | breadth, thickness,
// burial below the sand | detail level, handedness, tilt
export const ISLES=[
  // The antechamber
  ['fin',-1.562,18.754,7.846,.804,.807,1.019,1.894,0,1,.047],
  ['blade',1.603,19.671,4.117,.138,.977,1.029,1.496,1],
  ['shoulder',2.013,19.107,2.638,.311,.817,.825,.781,0],
  ['blade',12.89,20.03,8.231,.679,1.424,1.077,.841,0,-1,-.039],
  ['rift',12.61,17.029,6.94,2.911,.876,1.027,1.237,0],
  ['shoulder',10.294,18.811,3.622,.434,1.174,.756,1.224,0],
  ['shoulder',-4.846,11.412,5.384,.491,1.312,.941,.218,0],
  ['rift',-7.427,11.256,10.74,-.191,.81,.736,2.218,0],
  ['blade',-1.421,12.761,4.063,.092,.672,.826,.872,1],
  ['shoulder',-.533,11.52,2.511,-.31,1.137,.754,.838,0],
  ['blade',10.261,11.743,6.081,.567,.846,.964,2.468,0],
  ['fin',14.78,12.243,9.143,1.781,1.097,.736,3.128,1,-1],
  ['shoulder',8.795,11.712,3.441,-.719,1.481,.812,.709,0],
  ['shoulder',-8.115,6.796,4.191,.62,1.15,.878,1.209,1],
  ['shoulder',-12.074,3.582,6.572,1.617,.849,1.185,2.874,1],
  ['shoulder',-4.311,7.812,2.562,2.715,1.068,1.241,.602,1],
  ['shoulder',5.517,7.736,2.946,1.227,1.869,.782,1.128,1],
  // Inner walls
  ['sickle',-20.415,-3.751,18.831,-.832,.847,.661,3.173,0,1,-.072],
  ['rift',-15.737,-1.191,11.163,1.724,.716,.803,2.846,0],
  ['blade',-12.413,-3.891,6.832,.721,.761,1.061,1.224,0,1,-.133],
  ['blade',-19.33,2.25,12.345,1.139,1.166,.93,1.315,1,-1],
  ['fin',-17.497,9.42,13.634,-1.682,.934,.836,1.143,1,-1],
  ['shoulder',-12.478,-8.711,7.343,1.162,1.287,1.363,1.825,1],
  ['shoulder',-5.2,-8.94,4.46,-.52,1.732,1.166,1.184,1],
  ['shoulder',.706,-9.297,4.883,2.337,1.091,1.142,.512,1],
  ['rift',9.341,-8.947,6.496,-1.074,.926,1.096,2.331,0,-1],
  ['blade',9.711,-10.832,8.014,-.418,.888,1.618,1.917,1],
  ['fin',14.351,-10.236,12.321,1.325,.957,1.075,1.497,0],
  ['rift',17.417,-12.74,14.52,-.197,.848,1.067,2.41,0,-1,.318],
  ['blade',24.331,-7.183,15.67,.719,1.287,.838,2.87,1],
  ['shoulder',14.239,-5.594,4.363,.124,1.384,1.033,.493,1],
  ['shoulder',22.193,6.478,5.902,.541,1.274,.883,2.18,1],
  // Remnants at the far mouth of the valley
  ['vault',-22.747,-23.527,24.315,.478,1.16,.826,2.758,0,-1,-.046],
  ['rift',-9.491,-16.914,10.335,-.673,.745,.844,3.162,1],
  ['blade',-5.888,-21.839,9.74,1.682,.962,1.488,2.536,1,-1,.148],
  ['rift',1.814,-24.996,8.147,.543,1.243,.958,2.782,1,1,-.162],
  ['blade',14.676,-18.661,10.56,-.519,1.143,1.133,1.843,1,-1,.266],
  ['sickle',31.411,-28.753,25.38,.167,.844,1.113,1.368,1,1,.198],
  ['shoulder',24.621,-14.992,11.03,1.027,2.236,1.556,2.913,1],
  ['blade',34.811,14.276,13.479,.314,1.264,1.194,2.703,1,-1,-.143],
  ['fin',37.508,10.121,25.721,1.117,.947,.735,2.581,1,-1,.218],
  ['sickle',40.321,-4.612,16.017,.145,.987,.734,1.871,1,1,-.146],
  ['rift',44.542,-12.401,22.341,.482,.614,.847,1.784,1,-1,-.271],
  ['blade',35.42,-8.543,13.881,-.881,.753,.918,1.183,1]
];
const seed=prng(872738);
for(let j=0;j<39;j++){
  const x=-72+seed(-1.46,1.37)+j%17*9.12;
  const z=-33.23-16.41*Math.floor(j/17)+seed(-3.56,4.628);
  const h=seed(9.462,29.514);
  ISLES.push([seed.pick(['blade','sickle','rift','fin','shoulder']),x,z,h,seed(-1.544,1.357),seed(.683,1.318),seed(.64,1.573),seed(1.293,5.128),1,seed()>.5?1:-1,seed(-.219,.379)]);
}
// Leave negative space past the rostrum in the first approach.
ISLES[53][1]+=5.94;
ISLES[53][3]*=.81;
ISLES[70][3]*=.763;
export const mountAt=([name,x,z,h,r,s,d,y,l,side=1,tilt=0])=>({
  name,x,y:sandHeight(x,z)-y,z,rx:tilt*.204,ry:r,rz:tilt,sx:side*s*h*.01,sy:h*.01,sz:d*h*.01,l
});
