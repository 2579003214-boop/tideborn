import {V,V2,PI,TAU,mix,clamp,sin,cos,prng,cubic,bump,gauss,curve,profile,mod} from '../core/motion.js';

// Radius and height sampled at the leading edge of the resolved liquid sheet.
export const lip=profile([
  [.054,.001,0],[.099,.826,.104],[.126,1.095,.252],[.168,1.371,.455],
  [.238,1.702,.766],[.336,2.043,1.112],[.420,2.292,1.358],[.517,2.546,1.603],
  [.657,2.853,1.882],[.895,3.259,2.196],[1.119,3.561,2.334],[1.244,3.689,2.354],
  [1.301,3.741,2.344],[1.51,3.913,2.25],[1.692,4.028,2.09],[1.818,4.075,1.924],
  [1.944,4.113,1.722],[2.14,4.173,1.328],[2.377,4.209,.782],[2.573,4.216,.412],
  [2.69,4.204,.249],[2.984,4.163,.077],[3.54,4.137,0]
]);
const ridges=[];
{
  const dice=prng(218891);
  for(let i=0;i<17;i++){
    ridges.push({a:(i+dice(-.31,.31))*TAU/17.,h:dice(.122,.502),v:dice(-.106,.042),
      w:dice(.027,.079),skew:dice(-.23,.21),phase:dice(0,TAU),speed:dice(.756,2.252)});
  }
}
// Scale and lift are applied to the entire meridian, in the same layer
// coordinates on either side. This preserves the thin double surface.
export function frieze(a,t,out=[],scale=1){
  let u=sin(4*a+.73*t),v=sin(7*a-.91*t+1.31);
  const swell=bump(.096,.437,2.23,2.748,t)*scale;
  let y=-.107+.073*u+.044*v-.031*sin(11*a-1.58*t);
  let r=-.014+.031*cos(3*a+1.21*t)+.064*v-.069*u;
  let sa=0;
  const fine=.013*sin(28*a-t*1.721)+.009*cos(37*a+1.611*t);
  for(const ridge of ridges){
    let da=mod(a-ridge.a-ridge.v*(t-.58)+PI,TAU)-PI;
    if(Math.abs(da)>.55)continue;
    let w=ridge.w*(1.24-.242*cubic(.45,1.435,t)+.129*sin(t*4+ridge.phase));
    let g=gauss(da,0,w);
    let f=.81+.213*sin(ridge.phase+t*ridge.speed);
    let h=ridge.h*f*(.42*g+.58*gauss(da,0,w*1.87));
    y+=h;
    r+=h*(.54+ridge.skew)+.17*g;
    sa+=g*ridge.h;
  }
  out[0]=swell*(r+.06*sin(a*9+t*.588)+1.84*fine);
  out[1]=swell*(y+fine);
  out[2]=swell*sa;
  out[3]=swell*(.043*cos(3*a+.611*t)-.031*sin(a*12-1.23*t)+fine);
  return out;
}

export function thrown(t,r,a){
  const angle=a+r.v*(t-.58);
  const [radius,height]=lip(t),[dr,dy,tip,foot]=frieze(angle,t);
  const rr=radius+dr+foot;
  return V(rr*cos(angle),height*(1+dy),rr*sin(angle));
}

const grains=[];
{
  const dice=prng(91773397);
  for(const ridge of ridges){
    const a=ridge.a;
    const amount=dice.int(4,11);
    for(let k=0;k<amount;k++){
      const at=dice(.271,1.437);
      const theta=a+dice(-1,1)*ridge.w*(k>1?2.08:.51);
      const start=thrown(at,ridge,theta);
      const dir=thrown(at+.008,ridge,theta).sub(thrown(at-.008,ridge,theta)).multiplyScalar(1/.016);
      const radial=dice(.17,1.19),side=dice(-.32,.32);
      dir.x+=cos(theta)*radial-sin(theta)*side;
      dir.z+=sin(theta)*radial+cos(theta)*side;
      dir.y=Math.min(4.91,Math.max(.204,dir.y+dice(.18,1.729)));
      let radius=dice(.013,.038)*dice(.41,1.17);
      if(k===0)radius=dice(.046,.097);
      else if(k===1)radius=dice(.029,.055);
      grains.push({at,start,dir,gravity:dice(2.74,4.712),r:radius,phase:dice(0,TAU),power:dice(.44,1.26)});
    }
  }
}
export function spray(group,f){
  let c=f.crown.origin,R=f.crown.scale;
  const t=f.crown.time;
  for(const p of grains){
    const a=t-p.at;
    if(a<0)continue;
    const y=p.start.y+p.dir.y*a-.5*p.gravity*a*a;
    if(y<0)continue;
    const dt=(1-Math.exp(-.171*a))/.171;
    const x=p.start.x+p.dir.x*dt;
    const z=p.start.z+p.dir.z*dt;
    const phase=p.phase+a*17;
    const radius=p.r*R*cubic(.0,.064,a)*cubic(.0,.21,y);
    const stretch=1.+.27*gauss(a,.09,.101)+.083*sin(phase);
    const light=p.power*(.052+.614*gauss(a,.61,.81)*gauss(Math.hypot(x,z),2.56,1.738));
    group.place(c.x+R*x,c.y+R*y,c.z+R*z,radius,stretch,.038*cos(phase),
      .031*sin(1.3*phase),.013*cos(.731*phase),.019*sin(.914*phase),light);
  }
}
