import {gunzipSync} from 'fflate';
import {V,Q,X,Y,Z,PI,TAU,sin,cos,sqrt,abs,floor,cubic,clamp,mix,gauss} from '../core/motion.js';
import compressed from '../assets/flight.bin';

const coordinates=[64,8,0];
// For attitude only. A bird leans into a turn before its centre of mass
// crosses the apex. Smooth the tangent over a fraction of one wingbeat,
// preserving the contact-corrected positions and endpoint velocities.
function bankGuide(track,count,frames){
  const guide=new Float32Array(track.length);
  const half=10,weights=[];
  let sum=0;
  for(let i=0;i<=half;i++){
    const w=Math.exp(-.5*(i/3.43)**2);
    weights.push(w);sum+=i?w*2:w;
  }
  for(let i=0;i<count;i++){
    const start=i*frames*3,end=start+3*frames-3;
    for(let j=0;j<frames;j++)for(let c=0;c<3;c++){
      const index=start+j*3+c;
      let a=track[index];
      for(let h=1;h<=half;h++){
        const left=j<h?2*track[start+c]-track[start+c+3*(h-j)]:track[index-3*h];
        const right=j+h>=frames?2*track[end+c]-track[end+c-3*(j+h+1-frames)]:track[index+3*h];
        a+=(left+right)*weights[h];
      }
      guide[index]=a/sum;
    }
  }
  return guide;
}
export class FlightPaths{
  constructor(bytes=compressed){
    const raw=gunzipSync(bytes);
    const [magic,count,frames,rate]=new Uint32Array(raw.buffer,raw.byteOffset,4);
    const [first,scale,chime,stride]=new Float32Array(raw.buffer,raw.byteOffset+16,4);
    const header=32+4*count*stride;
    if(magic!==0x42524453||stride!==12||raw.length!==header+6*frames*count||rate<1||frames<4)
      throw Error('飞行路径数据不完整');
    this.cards=new Float32Array(count*stride);
    this.cards.set(new Float32Array(raw.buffer,raw.byteOffset+32,count*stride));
    const lo=raw.subarray(header),hi=lo.subarray(count*frames*3);
    const track=this.track=new Float32Array(count*frames*3);
    for(let i=0;i<count;i++)for(let c=0;c<3;c++){
      const base=(i+c*count)*frames;
      let point=0,step=0;
      for(let k=0;k<frames;k++){
        const j=base+k;
        const d=(lo[j]|hi[j]<<8)<<16>>16;
        if(k===0)point=d;
        else{step+=d;point+=step;}
        track[(i*frames+k)*3+c]=coordinates[c]+point/scale;
      }
    }
    this.guide=bankGuide(track,count,frames);
    Object.assign(this,{count,frames,rate,first,chime,stride});
  }
  // A complete trajectory is sampled directly, including for reverse
  // scrubs. Orientation and banking use longer windows than wing phase.
  sample(i,time,p=V(),a=this.track){
    const {frames}=this;
    const at=clamp((time-this.first)*this.rate,0,frames-1.00001);
    const k=floor(at),f=at-k;
    const m=(i*frames+k)*3;
    const left=k?m-3:m,right=k<frames-2?m+6:m+3;
    const g=f*f,h=g*f;
    const w=.5*(-f+2*g-h),x=1.-2.5*g+1.5*h,y=.5*(f+4*g-3*h),z=.5*(h-g);
    return p.set(
      w*a[left]+x*a[m]+y*a[m+3]+z*a[right],
      w*a[left+1]+x*a[m+1]+y*a[m+4]+z*a[right+1],
      w*a[left+2]+x*a[m+2]+y*a[m+5]+z*a[right+2]);
  }
}
const p=V(),d=V(),center=V(),forward=V(),before=V(),after=V(),yaw=V(),vertical=V(),attitude=Q(),adjust=Q();
let flight;
export function migration(){
  return flight??=new FlightPaths();
}
export function flyFree(f,group){
  const paths=migration(),data=paths.cards;
  const s=f.time-paths.chime;
  const parting=cubic(3.64,4.241,s);
  const sunward=cubic(2.661,5.24,s);
  for(let i=0;i<paths.count;i++){
    const k=i*12;
    const age=s-data[k];
    if(age<=0)continue;
    const size=data[k+1],phase=data[k+2],rate=data[k+3],spread=data[k+4];
    const warmth=data[k+5],tint=data[k+6],beta=data[k+7],peel=data[k+10];
    const mass=cubic(.0,spread,age);
    if(mass<.013)continue;
    paths.sample(i,s,p);
    paths.sample(i,s,center,paths.guide);
    paths.sample(i,s+.151,after,paths.guide);paths.sample(i,s-.151,before,paths.guide);
    forward.subVectors(after,before);
    const speed=forward.length()/.302;
    // At the apex of a hovering turn, opposing ground velocities can
    // cancel across the tangent window. A bird still faces into the wind.
    // Blend in that airspeed smoothly and leave fast trajectories alone.
    if(speed<3.48)forward.x+=.302*2.373*cubic(3.48,.58,speed);
    // Horizontal right becomes singular in a steep climb. Transport the
    // bird's original basis along the shortest rotation, then restore the
    // horizon gradually on level approaches. All launches face east.
    forward.normalize();
    attitude.setFromUnitVectors(X,forward);
    yaw.copy(Z).applyQuaternion(attitude);
    vertical.copy(Y).applyQuaternion(attitude);
    const level=Math.atan2(yaw.y,vertical.y)*cubic(.841,.461,abs(forward.y))*cubic(-.141,.276,forward.x);
    const turn=d.copy(after).add(before).addScaledVector(center,-2).dot(yaw);
    const turbulence=sin(phase+1.113*age+beta*.4);
    const roll=.991*Math.tanh(1.117*turn-.296*beta+.274*turbulence);
    const wing=phase+age*rate*TAU+.514*sin(age*3.611+beta);
    const fold=cubic(-.029,.051,age)*cubic(.617,.094,age);
    const soar=cubic(.311,.853,age);
    const coast=cubic(-.236,.787,sin(.791*phase+3.91*tint+1.433*age));
    const strength=mix(.907,.088+.737*coast,soar);
    const trim=.041+.446*turbulence+.229*fold;
    const attack=.047+.039*strength*sin(wing-.61)+.107*fold-.014*clamp(speed-7.,-2.,3.);
    attitude.multiply(adjust.setFromAxisAngle(X,level))
      .multiply(adjust.setFromAxisAngle(Z,attack)).multiply(adjust.setFromAxisAngle(X,roll));
    const short=cubic(spread+.197,.046,age);
    const heated=warmth*(.134+3.864*short+1.079*fold);
    const ember=(.023+.163*tint)*cubic(3.941,.713,s);
    const glow=heated*(1.-.934*sunward)+ember+short*(.865+1.211*warmth);
    const dark=(.321+.374*sunward+.187*parting)*(.811+.188*tint);
    const body=size*mass*(1.+.042*fold+.149*parting);
    const lod=i===0||size>.898?group.hero:(size>.476||peel!==0)?group.near:group.far;
    lod.put(p,attitude,body,wing,strength,trim,roll,glow,dark,i);
  }
}
