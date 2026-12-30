import {V,V4,X,Y,Z,Q,rotate,prng,cos,sin,TAU,PI,cubic,ease,bump,gauss,clamp,mix} from '../core/motion.js';

function medusa(id,p,r,level,params={}){
  const rng=prng(86185+id*93);
  return {
    id,p,r,level,base:rng(-.7,1.6),rear:rng(-.34,.34),lean:rng(-.498,.498),
    yaw:rng(0,TAU),period:rng(1.86,2.81)*Math.pow(r/.41,.142),phase:rng(-PI,PI),
    speed:rng(.461,.926),length:rng(.714,1.414),fan:rng(.717,1.231),curl:rng(-.782,.682),
    tint:rng(),seed:rng(),glow:rng(.61,1.18),answer:6.387+id*.07,
    ...params
  };
}

function spawn(){
  const bloom=[];
  function add(x,y,z,r,level,opt){
    bloom.push(medusa(bloom.length+1,V(x,y,z),r,level,opt));
  }
  // A single head crosses close enough to reveal the radial canals and
  // four curved gonads. The second one answers from further down.
  add(0,.015,0,.484,3,{base:.714,rear:-.208,lean:.15,yaw:-.118,period:2.349,phase:-1.801,
    speed:.483,answer:.681,tint:.597,glow:1,length:1.143,curl:.249,fan:.91,seed:.577});
  add(2.391,-1.801,-2.88,.612,3,{base:3.631,rear:.103,lean:-.33,yaw:1.483,period:2.878,phase:-.882,
    speed:.697,answer:3.603,tint:.188,glow:.861,length:1.276,fan:1.026,curl:-.38,seed:.411});
  add(-1.84,1.143,-1.46,.332,2,{base:0,lean:.27,rear:-.08,answer:1.281,tint:.19});
  add(-2.922,-.473,-3.815,.697,2,{base:0,lean:-.214,rear:-.08,answer:1.627,tint:.67});
  add(.997,1.491,-2.063,.365,2,{base:0,lean:-.179,answer:1.215,tint:.388});
  add(1.778,.885,-1.018,.297,2,{base:.995,lean:-.333,answer:1.567,tint:.834});
  add(.338,-1.396,-1.995,.278,2,{base:2.362,lean:.322,answer:2.886,tint:.836});
  add(3.732,-.845,-.905,.264,2,{base:2.511,lean:.174,answer:3.824,tint:.884});
  add(4.824,-1.881,-3.729,.626,2,{base:3.81,lean:.292,answer:4.071,tint:.467});
  add(-1.164,-2.928,-3.837,.622,2,{base:4.374,lean:.462,answer:4.268,tint:.338});
  add(-1.381,-3.641,-6.971,.431,2,{base:4.373,lean:.446,answer:4.293,tint:.11});
  add(3.906,-2.883,-5.738,.397,2,{base:4.113,lean:-.132,answer:4.621,tint:.673});
  const r=prng(785412);
  for(let i=0;i<184;i++){
    const p=i%3,z=p===0?r(-15.19,-4.13):r(-29.31,-8.015);
    const x=r(-1.287,.974)*Math.abs(z);
    const y=r(-.58,.472)*Math.abs(z)-1.28;
    if(z>-8 && Math.abs(x)<1.4 && y>-.6 && y<1.1)continue;
    const size=.113+.513*Math.pow(r(),1.74);
    const d=Math.sqrt((x-1.377)**2+(y+.422)**2+z*z);
    const answer=.88+.164*d+.38*Math.sin(x*.71+y*1.4)+r(-.15,.48);
    add(x,y,z,size,p===0?1:0,{base:r(.03,4.64),answer,glow:r(.386,.904)});
  }
  return bloom;
}
export const drift=spawn();
export function swim(a,s,p=V(),q=Q()){
  const u=s-a.base,w=TAU/a.period;
  const phase=u*w+a.phase;
  const drive=u+(.747*(sin(phase)-sin(a.phase))+.073*(sin(2*phase)-sin(2*a.phase)))/w;
  let roll=a.lean+.144*sin(.653*u+5.13*a.seed)+.042*sin(phase-1.);
  let pitch=a.rear+.117*cos(.862*u+8.13*a.seed)+.029*cos(phase+.21);
  const yaw=a.yaw+.213*sin(.512*u+15.11*a.seed)+.044*u;
  const l=drive*a.speed*a.r;
  p.copy(a.p);
  p.x-=l*sin(a.lean)+a.r*.146*(sin(1.237*u+5.13*a.seed)-sin(5.13*a.seed));
  p.y+=l*cos(a.lean)*cos(a.rear);
  p.z+=l*sin(a.rear)+a.r*.16*(sin(.91*u+8.13*a.seed)-sin(8.13*a.seed));
  q.setFromAxisAngle(Z,roll).multiply(rotate(X,pitch)).multiply(rotate(Y,yaw));
  return {p,q,phase,age:s-a.answer};
}

// The analytic surface is also evaluated off the GPU for clearance
// checks on the close pass. Local +Y points towards the apex.
export function exumbrella(a,s,angle,t,p=V()){
  const {phase}=swim(a,s);
  return bellAtPhase(a,phase,angle,t,p);
}
export function bellAtPhase(a,phase,angle,t,p=V()){
  const h=a.seed*TAU;
  const v=t*t;
  let c=.5+.5*cos(phase-.72*v+.044*sin(angle*4+h)*v);
  c=c*c;
  const alpha=1.394+.523*c;
  const arm=1.396/alpha;
  const r=arm*sin(alpha*t)+(.034-.043*c)*v*t-.041*v**5;
  const y=.847*arm*(cos(alpha*t)-cos(alpha))+.129*(1-v)-.068*v**4;
  const scallop=.023*cos(8*angle)+.011*cos(16*angle+.241*sin(angle*8+h));
  const bulge=.023*sin(angle*4+h)+.017*sin(angle*3+phase-.41*h);
  const w=1+bulge*v+v**4*(scallop+.006*sin(32*angle));
  return p.set(r*w*cos(angle),y+.041*v*sin(3*angle+phase-h)+v**4*scallop,r*w*sin(angle));
}
export function bellWorld(a,s,angle,t,out=V()){
  const {p,q}=swim(a,s);
  return exumbrella(a,s,angle,t,out).multiplyScalar(a.r).applyQuaternion(q).add(p);
}
