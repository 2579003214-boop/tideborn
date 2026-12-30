import {Mesh,DoubleSide} from 'three';
import {V,V4,prng,cubic} from '../../core/motion.js';
import {material,uniforms} from '../../core/gpu.js';
import {reflects} from '../../core/reflections.js';
import {plumage,tract} from './plumage.js';
import {bindPlumes,WingRig,distal} from './armature.js';
import skin from '../skinning.glsl';
import vs from './herald.vert.glsl';
import fs from './herald.frag.glsl';

// Test the posed vane at its lowest point, once. Keeping bind-space sites
// and skeletal addresses makes the water track the *deforming* pennon,
// including on a direct seek to the release shot.
export function wetSites(geometry,low){
  const {position,uv,aStation,aFeather}=geometry.attributes;
  const rig=new WingRig().pose(low,true),p=V(),x=V();
  const candidates=[],list=[],rng=prng(7449323);
  for(let i=0;i<position.count;i++){
    if(uv.getX(i)<.93||aFeather.getX(i)!==tract.primary||aFeather.getY(i)>0||
        Math.abs(aFeather.getZ(i)-.9)>.01)continue;
    p.fromBufferAttribute(position,i);
    const bone=aStation.getX(i),dist=p.distanceTo(distal);
    rig.world(low,p,bone,x);
    if(x.y>-.00011||dist<.00317)continue;
    const edge=Math.abs(2*uv.getY(i)-1.);
    candidates.push({p:p.clone(),bone,mark:rng()*(.49+edge*.51),dist});
  }
  candidates.sort((a,b)=>b.mark-a.mark);
  for(const c of candidates){
    const r=list.length<4?rng(.000373,.000731):.000093+.00039*rng()**3;
    if(list.some(e=>e.p.distanceTo(c.p)<1.26*(e.r+r)+.000334))continue;
    list.push({...c,r,shine:rng(.048,.391),lag:rng(.0,.101)});
    if(list.length===38)break;
  }
  return list;
}

export class Herald{
  constructor(stage,shadow){
    this.rig=new WingRig();
    const vertex=skin+'\n'+vs;
    const u={...stage.u,...uniforms({uSkeleton:this.rig.tex,uTemper:V4()})};
    this.temper=u.uTemper.value;
    this.pearl=V();
    const surface=material('Herald',vertex,fs,u,{side:DoubleSide});
    const mesh=this.model=new Mesh(bindPlumes(plumage()),surface);
    mesh.name='The last tern';
    mesh.frustumCulled=mesh.visible=false;
    reflects(mesh);
    stage.scene.add(mesh);
    shadow.register(mesh,vertex);
  }
  update(f){
    const w=f.herald,mesh=this.model;
    mesh.visible=!!w;
    if(!w)return;
    mesh.position.copy(w.position);
    mesh.quaternion.copy(w.rotation);
    mesh.scale.setScalar(w.size);
    this.rig.pose(w);
    this.temper.set(w.gold??1.72,w.flow??f.time,w.lid??1,w.light??1);
  }
  moisture(beads,f){
    const w=f.herald;
    if(!w||!f.dew?.low)return;
    const sites=this.sites??=wetSites(this.model.geometry,f.dew.low);
    const p=this.pearl;
    for(const a of sites){
      this.rig.world(w,a.p,a.bone,p);
      const r=a.r*cubic(104.286,104.467,f.time-a.lag)*cubic(-a.r,.00048,p.y);
      if(r>.000029&&p.distanceToSquared(f.eye)<.935)
        beads.place(p.x,p.y,p.z,r,.91,.031,.041,.019,.027,a.shine);
    }
  }
}
