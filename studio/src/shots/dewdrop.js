import {V,V4,X,Y,Z,PI,TAU,prng,cos,sin,mix,clamp,cubic,ease,gauss,profile,curve,bump} from '../core/motion.js';
import {azimuth,openSky} from './dawn.js';
export const CONTACT=14.163;
export const DROP=6.54;
export const POOL=12.785;
export const IMPACT=V(7.87,0,-22.81);
export const RADIUS=.0825;
const JOIN=2.352;

// A short sweep past the caustic of the inner light. Angles are measured
// at the moving centre of the bead, independent of the focus rack.
const lens=curve([
  // time,   yaw,    pitch,  distance/r, fov, roll, offset x and y
  [0,      .133,     .019,    16.83,   26.42,-.008, .122, .141],
  [.584,   .177,    -.026,    13.26,   27.56,-.056, .263, .096],
  [1.337,  .231,    -.094,     9.05,   29.33,-.124, .214,-.078],
  [2.167,  .107,    -.117,     6.61,   29.28,-.073, .046,-.114],
  [2.977, -.155,    -.041,     5.53,   28.69, .057,-.142,-.018],
  [3.658, -.334,     .065,     5.31,   28.44, .146,-.097, .042],
  [4.418, -.482,     .131,     5.74,   28.71, .193, .059, .046],
  [5.229, -.552,    .067,      6.75,   28.35, .141, .237,-.087],
  [5.807, -.582,    -.058,     8.66,   27.69, .067, .216,-.294],
  [6.245, -.592,    -.229,    11.47,   26.16, .024, .084,-.336]
]);
const history=curve([
  // time, centre in the headland set, strain
  [-1.53,8.421,2.493,-20.79,1.063],
  [-.42,8.236,2.044,-21.31,1.118],[0,8.158,1.91,-21.454,1.118],
  [.75,8.057,1.672,-21.7,.972],[1.57,7.967,1.507,-21.954,.969],
  [2.681,7.913,1.315,-22.213,1.024],[3.941,7.828,1.132,-22.47,.984],
  [5.121,7.816,.872,-22.654,1.02],[6.245,7.851,.534,-22.765,1.049],
  [7.362,7.87,.162,-22.809,1.067],[7.623,7.87,.088,-22.81,1.06]
]);
export function dropPath(t){
  const [x,y,z,stretch]=history(t-DROP);
  const center=V(x,y,z);
  center.w=RADIUS;
  return center;
}

const extras=[];
{
  const dice=prng(298139);
  for(let i=0;i<61;i++){
    const z=dice(-1.67,1.54);
    const x=dice(-3.56,3.74);
    const y=dice(-5.1,4.47);
    const r=dice(.0149,.044)*dice(.478,1.34);
    const phase=dice(0,TAU),speed=dice(.317,1.36);
    extras.push({x,y,z,r,phase,speed,bend:dice(.141,.57)});
  }
}
export function companions(group,f){
  const {center:c,radius:r}=f.dew;
  const t=f.time-DROP;
  const bloom=bump(-.34,.617,5.631,6.66,t);
  for(const [i,d] of extras.entries()){
    const q=t*d.speed,phi=d.phase;
    const y=d.y+q+.12*sin(phi+q);
    const x=d.x+sin(q*.442+phi)*d.bend;
    const z=d.z+.26*cos(q*.678+phi);
    const h=Math.hypot(x,y,z);
    const visibility=cubic(.96,1.37,h)*bump(-3.41,-1.87,4.62,6.71,y);
    const l=(.107+gauss(h,1.18,.61)*.76)*(.36+.64*sin(q+phi)**2);
    group.place(c.x+x*r,c.y+y*r,c.z+z*r,r*d.r*bloom*visibility,
      1.+.034*sin(q*6.+phi),.0,.0,.0,.0,l,0);
  }
  const age=t-JOIN;
  const axis=f.dew.touch;
  const displace=1.15-.429*age-.116*ease(-.094,.177,age);
  group.place(c.x+r*displace*axis.x,c.y+r*displace*axis.y,c.z+r*displace*axis.z,
    r*(.141+.0067*sin(3.27*t))*bloom*cubic(.263,.019,age),1.+.064*cos(7.*t),-.011,.021,0,0,.214);
  group.place(c.x-r*(1.447-.148*sin(t*.54)),c.y+r*(.962+.427*(t-3.67)),c.z-r*.612,
    r*.074*bloom,1.-.058*cos(t*5.),.007,-.016,0,0,.153);
}

function drawThreads(data,drop,f){
  const center=drop.heart;
  const s=f.local;
  for(let n=0;n<2;n++){
    const sign=n===0?1:-1;
    for(let i=0;i<20;i++){
      const q=i/19,offset=4*(i+n*20);
      const phase=sign*(q*6.763+s*.763)+.438+2.96*n;
      const height=sin(2.68*q+s*.613+n)*.126;
      const r=.049+.537*q**1.36+.042*sin(4.19*q+s*1.39+n);
      const z=r*sin(phase);
      data[offset]=center.x+r*cos(phase);
      data[offset+1]=center.y+.54*z+sign*(q-.087)*.213+q*height;
      data[offset+2]=center.z+.842*z+sign*.063;
      data[offset+3]=Math.sin(PI*q)**.696*(.41+.352*sin(q*7.36-2.71*s+2.96*n)+
        1.781*gauss(q,.493+.317*sin(1.24*s+2.77*n),.061));
    }
  }
}

export function macroSea(f){
  openSky(f,0);
  f.clock=9.24+(f.time-DROP)*.483;
  f.coast={surf:.481,fog:1.379,sky:1.36,light:2.11,glow:.751};
  f.sea.center=.096;
  f.sea.pool=V4(IMPACT.x,IMPACT.z,.846,4.75);
  f.sea.large=.101;
  f.sea.strength.set(.314,.284,.357);
  f.sea.reflection=.916;
  f.shadow=false;
  f.near=.018;f.far=2067;
  f.exposure=.777;
  f.bloom=.217;
  f.streak=.053;
  f.vignette=.411;
  f.grain=.014;
  f.contrast=1.037;
  f.under=0;
}
export function droplet(f,s){
  macroSea(f);
  f.shot='glass';f.cut=DROP;f.local=s;
  const a=sin(3.61*s+.748),b=sin(4.76*s+2.1);
  const [x,y,z,stretch]=history(s);
  const c=V(x,y,z),r=RADIUS;
  const [az,el,distance,fov,roll,dx,dy]=lens(s);
  const D=azimuth(az,el),right=V().crossVectors(D,Y).normalize();
  const up=V().crossVectors(right,D);
  f.eye=c.clone().addScaledVector(D,-distance*r);
  f.at=c.clone().addScaledVector(right,r*dx).addScaledVector(up,r*dy);
  f.fov=fov;
  f.roll=roll;
  f.focus=r*(distance-.647+.274*sin(.976*s+.431));
  f.aperture=.038-.019*gauss(s,3.317,1.84)+.007*gauss(s,5.63,.514);
  f.circle=.047;
  f.fringe=.001127;
  f.probe=c.clone();
  const heart=V4(.093*cos(s*1.261),-.174+.157*sin(s*1.422+.233),.074*sin(s*1.377),.167+.026*a);
  const tone=.814+.151*b+.22*gauss(s,1.51,.236)+.36*gauss(s,4.527,.34);
  const age=s-JOIN;
  const longitude=.459+.217*age;
  const latitude=.078+.267*age;
  const touch=V4(cos(longitude)*cos(latitude),sin(latitude),sin(longitude)*cos(latitude),
    .057*gauss(age,.108,.134)+.014*gauss(age,.256,.21));
  const shiver=V4(.136+1.882*age,.00471*bump(-.037,.18,.342,1.061,age),.169+.137*cubic(.03,.397,age),0);
  f.ember.set(c.x+r*heart.x,c.y+r*heart.y,c.z+r*heart.z,r*heart.w);
  f.dew={center:c,radius:r,heart,stretch:stretch+.041*a-.013*b,
    a:.041*sin(3.045*s+.681),b:.025*b,c:.018*sin(4.47*s),d:.019*sin(5.723*s+.472),
    glass:V4(1.28*tone,1.34,.971,.731),extras:companions,touch,shiver,
    drawThreads,threadLight:.262+.481*gauss(s,2.891,.553)+.216*gauss(s,4.62,.319)};
  f.seed={
    head:false,path:dropPath,r:r*.34,span:1.09,lift:.64,tail:.28*cubic(4.74,1.69,s)+.022,
    curl:.061,sparks:.483,width:.684,size:.292,rate:.51
  };
  f.power=.0262;
  f.optical=V4(.051+.317*gauss(s,.024,.19)+.214*gauss(s,JOIN+.139,.154)+.114*gauss(s,4.52,.213),.0,.047,.37);
  return f;
}
