import {sounder,shot} from '../../tools/depth-sounder.mjs';
import {writeFileSync} from 'node:fs';
import {V,Q,Y,Z,PI,TAU,prng,abs,sin,cos,clamp} from '../../src/core/motion.js';
const {fromAbove,probe,survey}=sounder();
const rng=prng(1013346);
const entries=[];
// Type 0–2 sea fans, 3–4 branches, 5–6 fingers.
// x, z, height, type, orientation, pigmentation, fluorescence
function attach(hit,h,type,yaw,tint,pulse,tilt=.36){
  if(!hit||hit.normal.y<.139)return false;
  const p=hit.point.clone().addScaledVector(hit.normal,-.027*h-.018);
  if(p.y>4.31||p.y<-7.3)return false;
  const up=Y.clone().lerp(hit.normal,tilt);
  up.x+=rng(-.127,.127);up.z+=rng(-.083,.104);
  const q=Q().setFromUnitVectors(Y,up.normalize()).multiply(Q().setFromAxisAngle(Y,yaw));
  entries.push([type,...p.toArray(),h,...q.toArray(),tint,pulse,rng(0,TAU),rng(.736,1.318)]);
  return true;
}
function outcrop(x,z,h,type=1,angle=rng(-1.41,1.22),tint=.6,pulse=.8,tilt=.36){
  return attach(fromAbove(x,z),h,type,angle,tint,pulse,tilt);
}
for(const m of [
  [2.49,19.673,2.21,1,.364,.937,1.096],
  [2.931,18.932,1.132,3,.688,.112,.791],
  [3.31,19.81,.921,4,.661,.273,.779],
  [2.611,20.18,.617,6,-.731,.141,.817],
  [8.421,20.117,2.961,0,-.532,.751,1.27],
  [7.978,19.732,1.873,2,-1.251,.714,.62],
  [8.292,20.413,1.456,5,.187,.037,.981],
  [8.363,17.673,1.771,1,-.911,.571,.932],
  [8.676,17.454,1.247,3,.877,.173,.832],
  [9.061,17.027,.69,4,.773,.277,.837],
  [-1.416,12.493,2.047,0,.642,.714,.856],
  [-1.064,12.811,1.371,2,1.659,.673,.915],
  [-.273,11.32,1.345,4,.375,.392,1.127],
  [.711,12.113,.716,5,1.4,.739,.737],
  [1.643,12.791,.657,6,.641,.233,.729],
  [7.632,11.473,1.611,2,-.367,.613,.847],
  [8.732,11.417,2.489,1,-.416,.819,.894],
  [7.114,11.438,1.384,6,.716,.091,.667],
  [7.181,12.421,1.216,3,.512,.067,.639],
  [6.173,9.717,.617,6,.415,.196,.862],
  [-4.427,10.724,2.839,2,1.216,.716,.631],
  [-2.974,10.449,1.542,5,.444,.236,.681],
  [-5.978,6.412,1.448,3,2.417,.271,.692],
  [3.642,7.752,.875,4,.237,.409,.771],
  [4.816,7.302,1.392,5,-.541,.727,.882],
  [6.541,7.828,1.412,3,.263,.273,.763],
  [-9.326,5.812,2.175,1,.102,.664,.526],
  [-11.432,.474,2.68,0,.693,.047,.439],
  [-8.142,-7.344,1.711,0,.682,.476,.493],
  [9.239,-7.312,2.573,1,-.891,.587,.614],
  [13.42,-4.431,3.271,2,-.369,.728,.818],
  [16.26,-7.62,2.477,0,-.712,.951,.651],
  [22.8,5.41,2.392,2,.831,.143,.712],
  [-11.42,-.717,1.67,4,.346,.229,.713],
])outcrop(...m);
const primary=entries.length;
// Smaller branches nestle in the lee of each larger fan.
for(const [type,x,y,z,h] of entries.slice()){
  if(h<.86)continue;
  for(let i=0;i<rng(3.1,6.8);i++){
    const s=rng(.14,.64)*h;
    const a=rng(0,TAU);
    outcrop(x+cos(a)*s,z+sin(a)*s,h*rng(.111,.427),rng.pick([3,4,5,6,6]),a,rng(.017,.569),rng(.127,.729));
  }
}
for(let j=0;j<97;j++){
  const x=rng(-17,28),z=rng(-12,14);
  if(Math.abs(z)<5.71&&x>-10.4&&x<7.77)continue;
  outcrop(x,z,rng(.291,1.34),rng.pick([3,5,6,6]),rng(0,TAU),rng(),rng(.16,.64));
}
const buf=new Float32Array(entries.flat());
writeFileSync(process.argv[2],Buffer.from(buf.buffer));
console.log(primary,'families',entries.length,'native inhabitants');
console.log('kinds',Array.from({length:7},(_,i)=>entries.filter(a=>a[0]===i).length));
