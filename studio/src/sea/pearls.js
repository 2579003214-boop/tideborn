import {V,TAU,sin,cos,cubic,prng,mix,clamp} from '../core/motion.js';
import {backJoint} from '../creatures/skeleton.js';
import {hidePoint} from '../creatures/anatomy.js';

// The rostral tubercles part the current into thin streams. In body space,
// sub-millimetre pockets shed in groups, accelerate out of the boundary
// layer and roll up along paired helices. The positions are reskinned with
// the live curve of the back so a change of frame rate never resets the flow.
const lanes=[
  [.0091,-.0841,.011,.181,.013],
  [.007,.0461,.008,.16,.017],
  [.0195,.108,.009,.081,.014],
  [.0291,-.136,.014,.105,.009],
  [.0545,.019,.012,.198,.009],
  [.0437,.149,.018,.069,.011],
  [.263,-.015,.017,.362,.009],
  [.264,.017,.017,.369,.011]
];
const s=prng(872349);
const streams=[];
for(let j=0;j<lanes.length;j++){
  const [u,v,r,lift,maxSize]=lanes[j];
  const spout=j>=6;
  let t=spout?-1.683+s(-.09,.09):-3.445+s(-.12,.12);
  const end=spout?-.839:-.142;
  while(t<end){
    const duration=spout?s(.036,.138):s(.023,.153);
    const n=Math.round(s(12,51)*(spout?1.64:1.));
    const h=s(.33,2.1)*lift;
    const phase=s()*TAU;
    const drift=s.normal(0,spout?.012:.026);
    const liftOff=spout?s(.88,1.14):s(.141,.389);
    const roll=s(-.013,.013);
    const energy=s(.39,1.2);
    for(let i=0;i<n;i++){
      const near=s.normal(.0,.045);
      const a=s()*TAU;
      const radius=.00096+maxSize*s()**3.31;
      streams.push({
        start:t+s.normal(0,.344)*duration,seed:s(),j,
        u:Math.max(.0034,u+r*.384*s.normal()),dv:v+r*.532*s.normal(),
        drift:drift+near*.294,spin:s(9.2,19.6),h:h*s(.84,1.23),
        speed:s(.841,1.05),lift:liftOff*s(.63,1.22),
        p:phase+near*1.32,amp:roll*(1+1.6*s()),a,
        life:s(.613,1.021),radius,opacity:s(.596,.978),energy
      });
    }
    t+=duration+s(.024,spout?.062:.171);
  }
}
streams.sort((a,b)=>a.start-b.start);
const M=167,N=67;
let patch=null;
function createRostrum(){
  const data=new Float32Array((M+1)*(N+1)*2),out=V();
  for(let i=0;i<=M;i++)for(let j=0;j<=N;j++){
    hidePoint(.0006+.738*(i/M)**1.43,.289*j/N,out);
    const q=2*(i*(N+1)+j);
    data[q]=out.y;data[q+1]=out.z;
  }
  return data;
}
function contact(u,v,out){
  const x=M*clamp((u-.0006)/.738,0,.99999)**(1/1.43),y=N*clamp(Math.abs(v)/.289,0,.99999);
  const i=x|0,j=y|0,l=x-i,m=y-j;
  const q=(i*(N+1)+j)*2,t=q+(N+1)*2,d=patch;
  const a=mix(mix(d[q],d[q+2],m),mix(d[t],d[t+2],m),l);
  const b=mix(mix(d[q+1],d[q+3],m),mix(d[t+1],d[t+3],m),l);
  return out.set(6.08-16*u,a,v<0?-b:b);
}
export function beadStreams(group,t,f,whale,scale){
  patch??=createRostrum();
  const p=V(),out=V();
  for(let i=0;i<streams.length;i++){
    const a=streams[i],age=t-a.start;
    if(age<.0)break;
    if(age>a.life)continue;
    const exit=1-Math.exp(-age*8.12);
    const u=a.u+(age-.067*exit)*a.speed*(.709+.216*cubic(-2.417,-.21,t));
    if(u>=.733)continue;
    const phase=a.p+age*a.spin;
    const offset=a.amp*exit;
    const theta=a.dv+a.drift*exit+offset*sin(phase)+.0042*sin(age*28.+a.a);
    const lift=age*(a.h+.165)+a.lift*.32*(1-Math.exp(-age*3.94));
    const roll=offset*2.94*cos(phase)+.056*age*sin(phase*1.832+a.a);
    const d=lift+roll+a.radius+.019;
    contact(u,theta,p);
    const lateral=theta*TAU;
    p.y+=d*cos(lateral)+age*age*.067;p.z+=d*sin(lateral);
    whale.point(p,backJoint(u),out);
    const gap=out.distanceTo(f.eye);
    const opacity=a.opacity*cubic(.002,.053,age)*cubic(a.life,.779*a.life,age)*
      cubic(.117,.612,gap)*cubic(.731,.518,u);
    const ambient=cubic(-2.411,-.457,t);
    const rad=a.radius*(.85+.31*exit)*a.energy*scale*(.701+.447*ambient);
    group.place(out.x,out.y,out.z,rad,a.seed,age,opacity);
  }
}
