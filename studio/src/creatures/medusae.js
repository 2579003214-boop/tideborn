import {Mesh,DoubleSide,BackSide,FrontSide,CustomBlending,OneFactor,OneMinusSrcAlphaFactor,
  DataTexture,RGBAFormat,LinearFilter,RepeatWrapping,
  DynamicDrawUsage,NoBlending,AdditiveBlending} from 'three';
import {V,V4,Q,PI,TAU,prng,cubic,clamp,max,min} from '../core/motion.js';
import {grid,instances,join,attribute} from '../core/geometry.js';
import {material,uniforms,uniform} from '../core/gpu.js';
import {swim,drift} from './colony.js';
import body from './cnidaria.vert.glsl';
import light from './cnidaria.frag.glsl';
import bellVS from './bell.vert.glsl';
import bellFS from './bell.frag.glsl';
import silkVS from './filaments.vert.glsl';
import silkFS from './filaments.frag.glsl';
import haloFS from './breath.glsl';
import arrivals from '../assets/lumen.bin';

function impulses(){
  if(arrivals.length!==192*81*4)throw Error('水母光波数据不完整');
  const t=new DataTexture(arrivals,192,81,RGBAFormat);
  t.wrapS=RepeatWrapping;
  t.minFilter=t.magFilter=LinearFilter;
  t.needsUpdate=true;
  return t;
}
const haloVS=`
in vec4 aCup;
in vec4 aTilt;
in vec4 aCycle;
in vec4 aForm;
uniform vec4 uColony;
out vec2 vCone;
out vec4 vHalo;
out vec3 vAura;
void main(){
  vec3 axis=UP+2.*cross(aTilt.xyz,cross(aTilt.xyz,UP)+aTilt.w*UP);
  vec3 p=aCup.xyz+axis*(.317*aCup.w);
  vec4 clip=uVP*vec4(p,1.);
  float pos=aForm.w;
  vec3 tint=mix(vec3(.018,.599,1.),vec3(.577,.291,.962),mask(.481,.97,pos));
  float d=length(p-uEye);
  vec3 fog=exp(-d*uExtinction);
  float w=.429+.531*aCycle.z;
  float lobe=g((aCycle.y-.397)/.426);
  float strength=aCycle.w*w*mask(.29,2.47,d/aCup.w);
  vAura=tint*fog*(.63+.493*cos(aCycle.x))*.698;
  vec3 c=mix(tint,vec3(1.,.608,.267),.389+.39*g((aCycle.y-.24)*5.));
  vHalo=vec4(c*fog*lobe*uColony.y,strength*uColony.x*uColony.z);
  vCone=(2.*uv-1.)*3.725;
  clip.xy+=aCup.w*vCone/(uLens.x*vec2(uLens.y,1.));
  gl_Position=clip;
}
`;

function append(fragments,kind,angle,length,width,m,n,noise) {
  const g=grid(m,n);
  const size=g.attributes.uv.count;
  const organs=new Float32Array(size*4),cells=new Float32Array(size*4);
  const organ=[kind,angle,length,width];
  for(let i=0;i<size;i++){
    organs.set(organ,4*i);cells.set(noise,4*i);
  }
  attribute(g,'aOrgan',organs,4);
  attribute(g,'aKnots',cells,4);
  fragments.push(g);
}
export function silk(level){
  const fragments=[];
  const rng=prng(633143);
  const n=[6,14,32,112][level];
  const h=[5,16,31,141][level];
  function noise(){return [rng(),rng(),rng(),rng()];}
  for(let j=0;j<n;j++){
    const side=j%4;
    const a=(j+rng(-.191,.19))*TAU/n;
    const length=side===0?rng(2.326,4.16):side===2?rng(.839,2.415):rng(.337,1.811);
    const width=rng(.00211,.005167)*(side===0?1.16:.931)*[5.29,2.979,1.741,1][level];
    append(fragments,0,a,length,width,1,h,noise());
  }
  if(level>0){
    for(let j=0;j<4;j++){
      const a=(j+.416)*TAU/4;
      append(fragments,1,a,rng(1.629,2.037),.174,[0,3,7,17][level],[0,18,67,233][level],noise());
      if(level>=2)append(fragments,2,a,.126,.155,level===3?106:37,level===3?12:6,noise());
    }
  }else for(let i=0;i<2;i++){
    append(fragments,1,i*PI,1.93,.174,1,6,noise());
  }
  return join(fragments);
}
const options={transparent:true,depthWrite:false,side:DoubleSide,blending:CustomBlending,
  forceSinglePass:true,blendSrc:OneFactor,blendDst:OneMinusSrcAlphaFactor};
const names=['aCup','aTilt','aCycle','aForm','aRelay'];
class Bloom{
  constructor(stage,mats,level,limit,order,shell,fibers,glass){
    this.stage=stage;
    this.level=level;
    this.limit=limit;
    this.meshes=[];
    const arrays=Object.fromEntries(names.map(name=>[name,new Float32Array((name==='aRelay'?1:4)*limit)]));
    this.bell=instances(shell,limit,arrays);
    this.fibers=instances(fibers,limit,arrays);
    this.halo=instances(grid(1,1),limit,arrays);
    for(const key of names){
      this.bell.attributes[key].setUsage(DynamicDrawUsage);
      this.fibers.setAttribute(key,this.bell.attributes[key]);
      this.halo.setAttribute(key,this.bell.attributes[key]);
    }
    const add=(g,m,offset)=>{
      const mesh=new Mesh(g,m);
      mesh.visible=false;
      mesh.name=m.name+' '+level;
      mesh.frustumCulled=false;
      stage.scene.add(mesh);
      mesh.renderOrder=order+offset;
      this.meshes.push(mesh);
      return mesh;
    };
    add(this.halo,mats.halo,-.25);
    if(level===3){
      add(this.bell,mats.inner,0);
      add(this.fibers,mats.silk,1);
      add(this.bell,mats.glass,2).onBeforeRender=glass.capture;
    }else{
      add(this.fibers,mats.silk,0);
      add(this.bell,mats.bell,1);
    }
    this.count=0;
    this.attrs=this.bell.attributes;
  }
  put(a,pose,intensity){
    if(this.count>=this.limit || intensity<.0001)return;
    const {p,q,phase,age}=pose;
    const i=this.count++,b=this.attrs;
    b.aCup.setXYZW(i,p.x,p.y,p.z,a.r);
    b.aTilt.setXYZW(i,q.x,q.y,q.z,q.w);
    b.aCycle.setXYZW(i,phase,age,a.seed,a.glow*intensity);
    b.aForm.setXYZW(i,a.length,a.fan,a.curl,a.tint);
    b.aRelay.setX(i,a.level===3?(a.id===1?1:-1):0);
  }
  commit(){
    const n=this.count;
    for(const m of this.meshes)m.visible=n>0;
    this.bell.instanceCount=this.fibers.instanceCount=this.halo.instanceCount=n;
    if(n)for(const key of names){
      const b=this.attrs[key];
      b.clearUpdateRanges();
      b.addUpdateRange(0,n*b.itemSize);
      b.needsUpdate=true;
    }
    this.count=0;
  }
}
export class Medusae{
  constructor(stage,glass){
    const u=this.u={...stage.u,...uniforms({uColony:V4(),tLumen:impulses()})};
    const head=(name,side,lens)=>material(name,body+bellVS,light+bellFS,
      {...u,uThrough:glass.image,uLensLayer:uniform(lens?1:0)},
      {...options,side,depthWrite:lens,blending:lens?NoBlending:CustomBlending});
    const mats={
      halo:material('Light retained in the water',haloVS,haloFS,u,{
        transparent:true,depthWrite:false,blending:AdditiveBlending}),
      bell:head('Medusae',DoubleSide,false),
      inner:head('Medusa, aboral reflection',BackSide,false),
      glass:head('Medusa, transmission',FrontSide,true),
      silk:material('Plumed arms and filaments',body+silkVS,light+silkFS,u,options)
    };
    const shell=[grid(16,7),grid(36,13),grid(84,32),grid(228,71)];
    const fibers=shell.map((_,level)=>silk(level));
    function bloom(level,n,index){return new Bloom(stage,mats,level,n,index,shell[level],fibers[level],glass);}
    this.far=bloom(0,256,5);
    this.middle=bloom(1,134,8);
    this.near=bloom(2,36,11);
    this.first=bloom(3,1,18);
    this.second=bloom(3,1,14);
    this.groups=[this.far,this.middle,this.near,this.first,this.second];
    this.stage=stage;
  }
  update(f){
    const h=f.jellies;
    if(h){
      this.u.uColony.value.set(h.glow??1,h.reply??1,h.emphasis??1,h.relay??1);
      const axis=V().subVectors(f.at,f.eye).normalize();
      const sorted=[];
      const list=h.list??drift;
      for(const a of list){
        if(h.only&&a.id!==h.only)continue;
        const pose=swim(a,h.time);
        const depth=axis.dot(pose.p)-axis.dot(f.eye);
        if(depth<-.76*a.r)continue;
        const weight=(h.amplitude?.(a,h,f)??1)*(a.level<2?h.far??1:1);
        if(weight<.001)continue;
        sorted.push({a,pose,weight,depth});
      }
      sorted.sort((a,b)=>b.depth-a.depth);
      let priority=0;
      for(const {a,pose,weight} of sorted){
        const layer=a.level===3?(priority++===0?this.second:this.first):this.groups[a.level];
        layer.put(a,pose,weight);
      }
    }
    for(const group of this.groups)group.commit();
  }
}
