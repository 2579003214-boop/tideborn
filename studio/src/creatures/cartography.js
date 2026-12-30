// Lines of light run in material coordinates from the orbital folds to
// the lower back. The branching is authored in (longitudinal station,
// azimuth), then laid on the same sections used by the animal.
import {Mesh,BufferGeometry,BufferAttribute,AdditiveBlending,DoubleSide} from 'three';
import {V,prng,PI,TAU,cos,sin,abs,max,min,clamp,mix,cubic,gauss,curve,noise2,fBm} from '../core/motion.js';
import {material,uniforms} from '../core/gpu.js';
import {grid,instances,attribute} from '../core/geometry.js';
import {hidePoint,mantle,blade} from './anatomy.js';
import {backJoint,wingJoint,tailJoint} from './skeleton.js';
import skinning from './skinning.glsl';
import hatch from './hatching.glsl';
import traceVS from './trace.vert.glsl';
import traceFS from './trace.frag.glsl';
import lanternVS from './lantern.vert.glsl';
import lanternFS from './lantern.frag.glsl';

// An artist's map of the currents in the coat. Two related but different
// arrangements on the opposite sides keep the large silhouette legible.
const map=[
  [[.303,.216],[.338,.193],[.384,.179],[.46,.158],[.524,.166],[.602,.198],[.661,.204],[.731,.173],[.795,.119],[.878,.075],[.908,.129]],
  [[.311,.232],[.367,.231],[.408,.218],[.482,.197],[.548,.187],[.66,.22],[.728,.225],[.821,.235],[.881,.328]],
  [[.298,.211],[.327,.181],[.381,.150],[.484,.117],[.568,.114],[.623,.133],[.718,.175]],
  [[.318,.251],[.352,.265],[.422,.266],[.48,.254],[.559,.260],[.611,.269],[.74,.252],[.821,.237]],
  [[.316,.269],[.351,.291],[.394,.332],[.493,.326],[.552,.311],[.611,.269]],
  [[.188,.088],[.234,.138],[.261,.165],[.289,.189],[.323,.19],[.37,.159],[.424,.132]],
  [[.014,.178],[.092,.139],[.144,.161],[.22,.179],[.269,.213],[.274,.232]],
  [[.079,.211],[.124,.193],[.19,.2],[.263,.208],[.276,.219]],
  [[.056,.288],[.083,.278],[.185,.288],[.238,.295],[.29,.27]],
  [[.352,.083],[.441,.095],[.524,.072],[.606,.093],[.718,.083],[.793,.122]],
  [[.641,.299],[.696,.31],[.739,.298],[.766,.27],[.82,.255],[.871,.3]]
];
const wings=[
  [[.048,.176],[.173,.128],[.274,.145],[.36,.109],[.544,.076],[.724,.132],[.912,.099],[.98,.039]],
  [[.127,.348],[.244,.279],[.425,.237],[.559,.278],[.75,.347],[.89,.271],[.957,.166]],
  [[.334,.874],[.487,.836],[.64,.877],[.718,.819],[.86,.744],[.945,.762]],
  [[.091,.314],[.276,.174],[.46,.143],[.636,.176],[.77,.184],[.837,.237]],
];
const tails=[
  [[.043,.12],[.147,.158],[.362,.094],[.59,.146],[.717,.173],[.829,.19],[.934,.248]],
  [[.124,.443],[.28,.356],[.51,.326],[.751,.27],[.849,.287],[.948,.34]],
  [[.156,.837],[.377,.842],[.62,.737],[.757,.721],[.927,.652]]
];

function atlas(){
  const random=prng(913754);
  const pos=[],nor=[],tan=[],attr=[],ink=[],idx=[];
  const motes=[],directions=[],params=[],mixers=[];
  let offset=0;
  const a=V(),b=V(),c=V(),d=V(),e=V();
  function strand(side,part,start,end,fn,h,weight,id,threads=1){
    const count=Math.max(24,Math.round((end-start)*(part?225:672)));
    const kind=part===0?hidePoint:part===1?mantle:blade;
    const onBody=(u,v,p)=>kind(u,side===1?v:1-v,p);
    const onBlade=(u,v,p)=>kind(u,v,side,p);
    const at=part?onBlade:onBody;
    const advance=(u,v)=>part===1?.341+u*.36:part===2?.91+.09*u:u;
    const joint=part===0?backJoint:part===1?wingJoint:tailJoint;
    const phase=random(0,61);
    const path=[];
    let len=0;
    for(let i=0;i<=count;i++){
      const s=i/count;
      const [u,vv]=fn(s);
      const v=clamp(vv,.004,.996);
      const dv=.00014;
      const p=at(u,v,V());
      at(clamp(u+dv),v,a).sub(at(clamp(u-dv),v,b));
      at(u,v+dv,c).sub(at(u,v-dv,d));
      const n=V().crossVectors(a,c).multiplyScalar(side*(part?-1:1)).normalize();
      const point=p.clone().addScaledVector(n,.0044+.0009*sin(s*49.+id));
      if(i>0)len+=point.distanceTo(path[i-1].point);
      const inst=advance(u,v);
      const bone=joint(u,side);
      let front=abs(inst-.283)+.009*sin(3.*len+id)+.0036*sin(10.3*len+phase);
      if(part===2)front-=.024;
      path.push({point,n,bone,s,len,front});
      if(i%2===0&&threads===1){
        const extra=random.int(2,7);
        for(let k=0;k<extra;k++){
          const spread=random()**1.67*(part===0?.131:.052);
          const center=V().copy(point).addScaledVector(c.normalize(),spread*random(-1,1));
          center.addScaledVector(a.normalize(),random(-.033,.033));
          center.addScaledVector(n,spread*random(.0,.42));
          motes.push(...center.toArray());
          directions.push(...n.toArray());
          params.push(bone,front,random(),random());
          mixers.push(random(),random(),random(),random());
        }
      }
    }
    for(let i=0;i<=count;i++){
      const {point,n,bone,s,len,front}=path[i];
      const tangent=e.subVectors(path[min(count,i+1)].point,path[max(0,i-1)].point).normalize();
      const width=h*(.69+.29*noise2(len*5.,phase,11)+.095*sin(len*14.7+phase));
      for(let j=0;j<2;j++){
        pos.push(point.x,point.y,point.z);
        nor.push(n.x,n.y,n.z);
        tan.push(tangent.x,tangent.y,tangent.z);
        attr.push(bone,len,s,front);
        ink.push(2*j-1,width,weight,phase);
      }
      if(i<count){
        const k=offset+i*2;
        idx.push(k,k+1,k+2,k+1,k+3,k+2);
      }
    }
    offset+=2*(count+1);
  }

  for(const side of [1,-1]){
    for(const [part,paths] of [map,wings,tails].entries()){
      for(let j=0;j<paths.length;j++){
        const points=paths[j];
        const curveAt=curve(points);
        const start=points[0][0],end=points[points.length-1][0];
        const packets=(j<2&&part===0)?5:(j<3?3:2);
        const phase=random(0,60),base=(part===0?.00365:.00277)*(j<2?1:.82);
        const energy=j===0?1.:random(.31,.76);
        for(let k=0;k<packets;k++){
          const shift=k===0?0:(k%2?1:-1)*(Math.ceil(k/2));
          const wing=part===0?1:2.44;
          const scale=wing*(k===0?.0035:.0045);
          strand(side,part,start,end,s=>{
            const u=mix(start,end,s);
            const v=curveAt(u)[0];
            const large=(noise2(phase,s*5.9,88)-.5)*.019*(side===1?.69:1.);
            const eddy=sin(phase+s*9.87+noise2(idSafe(j),s*5.39)*.55);
            const variation=(.45+.449*eddy+.18*noise2(idSafe(k),s*27.+phase,76));
            const line=shift*wing*(.0036+.0074*variation);
            const ripple=(fBm(s*24.8,phase+.56*k,3,53)-.5)*scale;
            return [u,v+large*wing+line+ripple];
          },base*(k===0?1:random(.27,.69)),energy*(k===0?1:random(.14,.487)),phase,k+1);
        }
      }
    }
  }
  const g=new BufferGeometry();
  attribute(g,'position',pos,3);attribute(g,'normal',nor,3);
  attribute(g,'tangent0',tan,3);attribute(g,'detail0',attr,4);attribute(g,'ink',ink,4);
  g.setIndex(idx);
  const emitters=instances(grid(1,1),motes.length/3,{
    node:new Float32Array(motes),axis:new Float32Array(directions),event:new Float32Array(params),seeds:new Float32Array(mixers)
  });
  return {g,emitters};
}
function idSafe(i){return 19.1671+i*3.7712;}

export function cartography(whale){
  const {g,emitters}=atlas();
  const u=whale.u;
  const strokes=new Mesh(g,material('Gold current',skinning+hatch+traceVS,traceFS,u,{
    side:DoubleSide,depthWrite:false,transparent:true,blending:AdditiveBlending,forceSinglePass:true
  }));
  const sparks=new Mesh(emitters,material('Capillary fires',skinning+lanternVS,lanternFS,u,{
    transparent:true,depthWrite:false,blending:AdditiveBlending
  }));
  strokes.frustumCulled=sparks.frustumCulled=false;
  strokes.renderOrder=13;sparks.renderOrder=14;
  whale.group.add(strokes,sparks);
  whale.chart={strokes,sparks};
}
