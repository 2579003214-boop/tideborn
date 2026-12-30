import {Scene,Mesh,DoubleSide,NoBlending,InstancedBufferAttribute,DynamicDrawUsage,
  Matrix4,PerspectiveCamera} from 'three';
import {createTarget,material,uniforms,Pass,placeCamera} from '../core/gpu.js';
import {timeline} from '../shots/timeline.js';
import {flyFree} from '../creatures/ascension.js';
import silver from '../creatures/pilchard.vert.glsl';
import feathers from '../creatures/tern.vert.glsl';
import paths from './travel.glsl';
import tiles from './reach.glsl';

// Never reuse pixels, poses or camera state from a previous refresh. A
// short, signed look-ahead is evaluated even on the very first frame after
// a seek. At an edit we look back inside the same take instead.
export function exposureEnd(f){
  if(!f.shutter||(!f.school&&!f.terns?.release))return null;
  const end=timeline(f.time+f.shutter);
  if(end.shot===f.shot)return end;
  const start=timeline(f.time-f.shutter);
  return start.shot===f.shot?start:null;
}
const inputs=`
#define EXPOSURE
uniform mat4 uAtClose;
in vec4 aEndPoint;
in vec4 aEndFrame;
in vec4 aEndGesture;
out vec4 vAtClose;
`;
class Pair {
  constructor(scene,group,mat,originals){
    const g=group.mesh.geometry;
    const output=key=>{
      const a=new InstancedBufferAttribute(new Float32Array(group.limit*4),4);
      a.setUsage(DynamicDrawUsage);
      g.setAttribute(key,a);
      return a;
    };
    this.ids=group.ids;
    this.points=output('aEndPoint');
    this.rotations=output('aEndFrame');
    this.gestures=output('aEndGesture');
    this.start=originals.map(name=>g.attributes[name]);
    this.mesh=new Mesh(g,mat);
    this.mesh.frustumCulled=false;
    scene.add(this.mesh);
  }
  get count(){return this.mesh.geometry.instanceCount;}
  same(i){
    this.points.copyAt(i,this.start[0],i);
    this.rotations.copyAt(i,this.start[1],i);
    this.gestures.copyAt(i,this.start[2],i);
  }
  upload(){
    const n=this.count;
    this.mesh.visible=n>0;
    if(n)for(const a of [this.points,this.rotations,this.gestures]){
      a.clearUpdateRanges();a.addUpdateRange(0,4*n);a.needsUpdate=true;
    }
  }
}
// Re-evaluate the hinged wings and the full bank at shutter close. Numbers
// are the stable launch identities. A fledgling crossing the birth threshold
// in the interval retains its opening pose instead of moving to the origin.
export class OtherWing {
  constructor(capacity){
    this.index=new Int32Array(capacity);
    this.owners=new Array(capacity);
    this.far=this.near=this.hero=this;
  }
  put(p,q,size,phase,stroke,trim,bank,light,dark,id){
    const set=this.owners[id];
    if(!set)return;
    const i=this.index[id];
    set.points.setXYZW(i,p.x,p.y,p.z,size);
    set.rotations.setXYZW(i,q.x,q.y,q.z,q.w);
    set.gestures.setXYZW(i,phase,stroke,trim,bank);
    this.owners[id]=null;
  }
  sample(f,groups){
    this.owners.fill(null);
    for(const set of groups)for(let i=0;i<set.count;i++){
      const id=set.ids[i];
      if(id<0){set.same(i);continue;}
      this.index[id]=i;this.owners[id]=set;
    }
    flyFree(f,this);
    for(let id=0;id<this.owners.length;id++)this.owners[id]?.same(this.index[id]);
  }
}
export class Shutter {
  constructor(stage,shoal,terns){
    this.stage=stage;
    this.shoal=shoal;
    this.view=new PerspectiveCamera();
    this.motion=createTarget(2,2,true,false,true);
    this.nearby=createTarget(2,2,true,false,true);
    const u=this.u={...stage.u,...uniforms({tFront:stage.img.depthTexture,uAtClose:new Matrix4(),uReach:6})};
    const pair=(scene,groups,name,source,keys)=>{
      const coverage=material(name,inputs+source,paths,u,{
        depthWrite:false,depthTest:false,side:DoubleSide,blending:NoBlending
      });
      return groups.map(g=>new Pair(scene,g,coverage,keys));
    };
    this.water=new Scene();this.air=new Scene();
    this.fish=pair(this.water,shoal.groups,'Scale motion',silver,['aOrigin','aQuat','aSwim']);
    this.birds=pair(this.air,[terns.far,terns.near,terns.hero],'Wing motion',feathers,['aBird','aFrame','aWingbeat']);
    this.wings=new OtherWing(terns.far.limit+terns.hero.limit+terns.near.limit);
    this.kits=uniforms({tMotion:this.motion.texture,tReach:this.nearby.texture});
    this.tile=new Pass('Exposure reach',tiles,{...stage.u,...this.kits});
  }
  prepare(f){
    this.active=false;
    const {stage:s}=this;
    if(!s.hdr||s.quality<.79||!f.shutter)return false;
    const dest=exposureEnd(f);
    if(!dest)return false;
    const flock=!!f.terns?.release;
    const sets=flock?this.birds:this.fish;
    this.scene=flock?this.air:this.water;
    if(!sets.some(set=>set.count))return false;
    this.view.aspect=s.camera.aspect;
    placeCamera(this.view,dest);
    this.u.uAtClose.value.multiplyMatrices(this.view.projectionMatrix,this.view.matrixWorldInverse);
    if(flock)this.wings.sample(dest,sets);
    else{
      const current=dest.school.escort?this.shoal.escort:this.shoal.formation;
      current.atClose(dest.school.time??dest.time,sets);
    }
    for(const set of sets)set.upload();
    const {x:w,y:h}=s.size;
    this.u.uReach.value=Math.min(8,1.15+.00851*h);
    this.motion.setSize(w,h);
    this.nearby.setSize(Math.ceil(w/8),Math.ceil(h/8));
    this.active=true;
    return true;
  }
  capture(input){
    if(!this.active)return;
    const {stage:s}=this,r=s.renderer;
    this.u.tFront.value=input.depthTexture;
    r.setRenderTarget(this.motion);
    r.setClearAlpha(0);r.clear(true,false,false);r.setClearAlpha(1);
    r.render(this.scene,s.camera);
    this.tile.run(r,this.nearby);
  }
}
