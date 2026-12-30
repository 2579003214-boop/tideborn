import fs from 'node:fs';
import {V,Q,X,Y,Z,rotate,clamp,mix,PI,TAU,DEG} from '../../src/core/motion.js';
import {backJoint,wingJoint,tailJoint} from '../../src/creatures/skeleton.js';
import {hidePoint,wingPoint,flukePoint,dorsalPoint,Xat,Uat,section} from '../../src/creatures/anatomy.js';
import {sampler} from './observatory.mjs';
const {set,point,normal,station}=sampler();
const start=45.25,end=78.75,rate=96;
const frames=Math.round((end-start)*rate)+1;
const strands=7,samples=37;
const width=strands*15+samples*4;
function markers(t,data,o){
  set(t);
  const vec=v=>{v.toArray(data,o);o+=3;};
  for(let i=0;i<strands;i++){
    const {edge,lead,normal,span,aft}=station(i);
    vec(edge);vec(lead);vec(normal);vec(span);vec(aft);
  }
  for(let i=0;i<samples;i++){
    const u=.008+.931*i/(samples-1);
    const [top,mid,low,w]=section(u);
    vec(point(V(Xat(u),.5*(top+low),0),backJoint(u)));
    data[o++]=.51*(top-low)*.41+w*.59;
  }
  return o;
}
let field=new Float32Array(5+frames*width);
field.set([frames,rate,start,strands,samples]);
let offset=5;
for(let i=0;i<frames;i++)offset=markers(start+i/rate,field,offset);
if(offset!==field.length||field.some(x=>!Number.isFinite(x)))throw Error('Invalid station data');
console.log(frames,'rig samples',offset*4,'bytes');
fs.writeFileSync(process.argv[2],Buffer.from(field.buffer));
