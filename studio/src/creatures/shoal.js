import {Mesh,DoubleSide,DynamicDrawUsage} from 'three';
import {V,V4,Q,abs,max,min,clamp,TAU} from '../core/motion.js';
import {instances} from '../core/geometry.js';
import {material,uniform} from '../core/gpu.js';
import {Formation} from './current.js';
import escort from '../assets/escort.bin';
import {pilchard} from './pilchard.js';
import vertex from './pilchard.vert.glsl';
import fragment from './pilchard.frag.glsl';
const names=['aOrigin','aQuat','aSwim','aScale'];
class SetOfFish{
  constructor(stage,mat,lod,count){
    this.limit=count;this.size=0;
    this.ids=new Int32Array(count);
    const attr=Object.fromEntries(names.map(k=>[k,new Float32Array(4*count)]));
    const g=this.g=instances(pilchard(lod),count,attr);
    g.instanceCount=0;
    for(const key of names)g.attributes[key].setUsage(DynamicDrawUsage);
    const mesh=this.mesh=new Mesh(g,mat);
    mesh.name='Silver current '+lod;
    mesh.frustumCulled=false;
    mesh.visible=false;
    stage.scene.add(mesh);
  }
  write(x,y,z,len,a,b,c,d,phase,drive,turn,tint,bias,scale,shadow=1,id=-1){
    const g=this.g.attributes;
    const i=this.size++;
    this.ids[i]=id;
    g.aOrigin.setXYZW(i,x,y,z,len);
    g.aQuat.setXYZW(i,a,b,c,d);
    g.aSwim.setXYZW(i,phase,drive,turn,tint);
    g.aScale.setXYZW(i,bias,scale,shadow,0);
  }
  commit(){
    this.mesh.visible=this.size>0;
    this.g.instanceCount=this.size;
    if(this.size>0)for(const k of names){
      const a=this.g.attributes[k];
      a.clearUpdateRanges();a.addUpdateRange(0,this.size*4);a.needsUpdate=true;
    }
    this.size=0;
  }
}
export class Shoal{
  constructor(stage){
    const u=this.u=uniform(V4(1,0,1,1));
    this.ribbon=uniform(V4());
    this.glints=uniform(Array.from({length:5},()=>V4()));
    const mat=material('The silver current',vertex,fragment,{...stage.u,uSchool:u,uAfterglow:this.ribbon,uReflectedWhale:this.glints},{side:DoubleSide});
    this.groups=[12288,9712,3712,507].map((n,lod)=>new SetOfFish(stage,mat,lod,n));
    this.formation=new Formation();
    this.escort=new Formation(escort,V(48,12,0));
    this.stage=stage;
  }
  pick(x,y,z,l){
    const {basis:b,eye:e,tan:h,aspect:r,quality:q}=this;
    x-=e.x;y-=e.y;z-=e.z;
    const d=-b[6]*x-b[7]*y-b[8]*z;
    if(d<-.56*l)return;
    const v=h*d;
    if(abs(x*b[3]+y*b[4]+z*b[5])>v+l*.86 ||
       abs(x*b[0]+y*b[1]+z*b[2])>r*v+l*1.09)return;
    const height=l*q/max(.01,2*v);
    let level=height>.167?3:height>.091?2:height>.0471?1:0;
    const all=this.groups;
    while(level>=0&&all[level].size>=all[level].limit)level--;
    if(level>=0)return all[level];
  }
  put(p,q,l,phase,drive=.6,turn=0,tint=.457,bias=.037,scale=1,shadow=1,lod=null){
    const bank=lod===null?this.pick(p.x,p.y,p.z,l):this.groups[lod];
    if(bank&&bank.size<bank.limit)bank.write(p.x,p.y,p.z,l,q.x,q.y,q.z,q.w,phase,drive,turn,tint,bias,scale,shadow);
  }
  update(f){
    const row=f.school;
    if(row){
      const {stage:s}=this;
      this.basis=s.u.uBasis.value.elements;
      this.eye=s.eye;
      this.tan=s.u.uLens.value.x;
      this.aspect=s.u.uLens.value.y;
      this.quality=(row.lod??1)*clamp(s.quality,.57,1.2);
      this.u.value.set(row.glint??1,row.pulse??0,row.light??1,row.fire??1);
      if(row.reflectors){
        for(let j=0;j<5;j++)this.glints.value[j].copy(row.reflectors[j]);
      }else this.u.value.y=0;
      if(row.tail)this.ribbon.value.copy(row.tail);
      else this.ribbon.value.set(f.ember.x,f.ember.y,f.ember.z,0);
      if(row.compose)row.compose(f,this);
      else if(row.escort)this.escort.swim(this,row.time??f.time);
      else this.formation.swim(this,row.time);
    }
    for(const g of this.groups)g.commit();
  }
}
