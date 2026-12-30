// Author wind and the large-scale flock motion in world space. One last
// fluke beat is apparent in the flock after the last plates of skin lift.
import {writeFileSync,mkdirSync} from 'node:fs';
import {coat,points,MovingCoat} from './coat.mjs';
import {V,X,Y,Z,Q,rotate,abs,PI,TAU,sin,cos,clamp,ease,cubic,mix,gauss,prng} from '../../src/core/motion.js';
import {Skeleton,posture} from '../../src/creatures/skeleton.js';
import {CHIME} from '../../src/creatures/emission.js';
import {airShape} from '../../src/creatures/airShape.js';

const count=Number(process.argv[2]||1048);
const dir=process.argv[3]||'qa/tmp/flight';
mkdirSync(dir,{recursive:true});
const rng=prng(44534),surface=coat();
const birds=points(surface,rng,count);
const frames=451,fps=60,start=-.098;
const fields=12,offset=8+fields*count;
const block=new Float32Array(offset+frames*count*3);
block.set([count,frames,fps,start,fields,CHIME,0,0]);

for(let i=0;i<birds.length;i++){
  const b=birds[i],p=b.p;
  const tail=cubic(-4,-8.1,p.x),wing=cubic(1.47,3.95,abs(p.z));
  const hero=i===0,far=p.z<-.2;
  const blaze=hero||((p.z>0||p.x< -8)&&rng()<.048);
  const kiss=rng();
  const phase=rng(0,TAU);
  const scale=hero?1.289:blaze?rng(.733,1.074):rng(.239,.438)*(.92+kiss**4*.586);
  const size=scale*(1.-.14*tail+.06*wing)*(far?.847:1.);
  const leader=blaze||rng()<.106;
  const veer=p.z*.76+p.y*.675-.217*sin(p.x*2.371)+rng(-.18,.18);
  const wind=sin(.71*p.x+.3)+.446*sin(1.87*p.x-.933*p.z)+.361*p.y;
  const squad=Math.floor((p.x+10.)*.7)+(veer<0?17:0)+(p.y<-.5?34:0);
  const twist=squad*1.379;
  const rz=rng(-1,1),ry=rng(-1,1),rx=rng(-1,1);
  const separation=blaze?1.774:leader?1.23:rng(.29,.942);
  b.birth=Math.max(.035,b.birth+rng(-.029,.054));
  if(hero)b.birth=3.517;
  const beta=clamp(veer*.376+.39*ry,-1.31,1.31);
  const rate=rng(.72,1.17)+.372*(1.-size);
  const open=hero?.328:rng(.198,.417)+.113*size;
  const warmth=hero?1.071:blaze?rng(.494,.865):rng(.118,.582);
  Object.assign(b,{p,hero,blaze,leader,size,phase,wind,twist,ry,rx,rz,separation,beta,far,
    tail,wing,squad,kiss,veer,rate,open});
  const lift=ry+.963*sin(phase*.31+p.x*.49);
  const branch=hero?0:leader&&rng()<.56?1+rng.int(0,2):0;
  b.free=branch||0;
  b.colour=rng();
  b.peel=(hero?4.43:4.934-.283*wing-.157*tail-.216*kiss+.13*rz+.152*ry+.141*sin(twist));
  block.set([b.birth,size,phase,rate,open,warmth,b.colour,beta,p.x,p.z,b.free,lift],8+i*fields);
}
const animal=new MovingCoat(),ghost=new Skeleton(),v=V(),n=V(),u=V(),aim=V(),axis=V();
const rotateAir=Q();
const extent=[1e6,0,1e6,0,1e6,0];
for(let k=0;k<frames;k++){
  const s=start+k/fps;
  animal.at(s);
  const w=animal.w;
  const {rotation:heading,scale:airScale,gather:curve}=airShape(ghost,s,w);
  for(let i=0;i<count;i++){
    const b=birds[i],{p,birth,phase,hero,blaze,size,wind,twist,rx,ry,rz,tail,wing,beta,kiss}=b;
    const age=Math.max(0,s-birth);
    const startle=1.-Math.exp(-age*3.48);
    const brace=cubic(.01,.661,age);
    const reunion=curve*cubic(-.034,.699,age);
    const shape=cubic(2.41,4.22,s)*cubic(.028,.519,age);
    const freed=cubic(0,.414,age);
    const away=Math.max(0,s-b.peel);
    const rush=1.-Math.exp(-away*1.32);
    const split=away-.83333333*(1.-Math.exp(-away*1.2));
    const swoop=ease(0.,2.91,away);
    const flight=s-birth;
    const side=b.veer>=0?1:-1;

    animal.world(b,v);
    animal.vector(b,n);
    // A pulse normal to the coat frees the smaller birds in closely
    // related little arcs. The leading few range out past the others.
    const breathe=.124+.076*sin(phase+age*1.74);
    const peel=startle*((.486+.871*b.separation)*(1.-shape)+breathe);
    v.addScaledVector(n,peel);
    const lift=(.42+.737*b.separation)*brace;
    const cadence=(.68+.48*kiss)*age+twist;
    v.x+=lift*(.463*wind+1.186*rx-.654+.374*cos(cadence));
    v.y+=lift*(.522+.933*ry+.514*sin(phase+.941*age)+.37*wind);
    v.z+=lift*(.466*side+1.313*rz+.563*cos(phase+.779*age));
    // An immaterial central spine gives the air mass one more swimming
    // stroke. It is driven by the same joint hierarchy as the solid coat.
    const scale=airScale+.096*swoop;
    ghost.skinPoint(p,b.bone,u);
    u.x+=1.484;
    u.multiplyScalar(scale);
    u.x-=1.484;
    u.applyQuaternion(heading).add(w.position);
    ghost.normal(b.n,b.bone,n).applyQuaternion(heading);
    u.addScaledVector(n,.12+.121*sin(phase+1.643*age)+.043*cos(.71*p.x));
    const parallax=.116+.21*wing+.033*tail;
    u.x+=(rx+.43*sin(1.934*s+phase))*parallax;
    u.y+=(ry+.55*sin(2.461*s+phase))*parallax;
    u.z+=(rz+.417*cos(2.231*s+phase))*parallax;
    v.lerp(u,reunion);
    if(b.free!==0){
      const skate=startle*(.84+.26*b.separation)*cubic(-.213,.941,age);
      const right=b.free===1;
      const sign=b.free===2?-1:1;
      v.x+=skate*(rx*1.28+(right?.691:-.843)+.312*sin(age*2.+phase));
      v.y+=skate*(ry*1.77+sign*(1.42+.67*sin(age*1.73+phase)));
      // Keep the leading edge of the near flipper room to pass the lens.
      // These launches already start several metres closer to the viewer.
      const approach=right?2.614-3.413*cubic(.69,3.87,p.z):-1.69;
      v.z+=skate*(rz*1.34+approach+.741*cos(age*.94+phase));
    }
    // Rolling wind propagates from the tips of the flock inwards,
    // leaving long ascending and descending streams against the sun.
    const liftwave=sin(.422*p.x-.773*away-.7)+.296*sin(.959*p.x+.714*away);
    const spiral=1.148*away-.416*p.x+twist*.194;
    const tier=clamp(p.y*.556+p.z*.24+.298*sin(twist),-1,1);
    const spread=.979+1.316*kiss+.594*abs(b.veer);
    const parallel=.156*p.x+.276*wind;
    const direction=.587*beta+.758*ry+.647*wind;
    v.x+=split*(1.934+parallel+rx*1.519+.86*sin(twist)+.519*direction);
    v.y+=split*(.784+1.339*ry+1.684*liftwave+1.812*tier+.843*cos(twist)+.632*wind)
      +rush*spread*(sin(spiral)-sin(spiral-.76*away))*.673;
    v.z+=split*(1.367*rz-1.896+1.47*wind+.481*p.z)
      +rush*spread*(cos(spiral)-cos(spiral-.76*away))*.808;
    if(hero){
      const f=cubic(-.016,.689,age);
      v.x+=f*(.511+1.247*age);
      v.y+=f*(.409+.433*age+.642*sin(2.87*age-.92));
      v.z+=f*(.931+1.456*age);
    }
    if(!Number.isFinite(v.x+v.y+v.z))throw Error('lost member '+i);
    extent[0]=Math.min(extent[0],v.x);extent[1]=Math.max(extent[1],v.x);
    extent[2]=Math.min(extent[2],v.y);extent[3]=Math.max(extent[3],v.y);
    extent[4]=Math.min(extent[4],v.z);extent[5]=Math.max(extent[5],v.z);
    v.toArray(block,offset+(k*count+i)*3);
  }
}
writeFileSync(dir+'/targets.f32',Buffer.from(block.buffer));
console.log({area:surface.area.toFixed(2),count,frames,fps,extent,large:birds.filter(b=>b.blaze).length,
  begin:Math.min(...birds.map(b=>b.birth)),last:Math.max(...birds.map(b=>b.birth))});
