import {Group,Mesh,DoubleSide} from 'three';
import {V4,clamp} from '../core/motion.js';
import {material,uniform,uniforms} from '../core/gpu.js';
import {rocks} from './geology.js';
import {sand,ISLES,mountAt} from './bathymetry.js';
import {Orchard} from './orchard.js';
import vertex from './reef.vert.glsl';
import frag from './reef.frag.glsl';

export function reefRock(row,shade){
  const r=mountAt(row);
  const rock=new Mesh(rocks()[r.name][r.l],shade);
  rock.name='Reef / '+r.name;
  rock.position.set(r.x,r.y,r.z);
  rock.scale.set(r.sx,r.sy,r.sz);
  rock.rotation.set(r.rx,r.ry,r.rz,'YXZ');
  rock.matrixAutoUpdate=false;
  rock.updateMatrix();
  return rock;
}
export class Reef{
  constructor(stage,shadow){
    this.stage=stage;
    const group=this.group=new Group();
    group.name='The sanctuary';
    group.visible=false;stage.scene.add(group);
    const uReef=this.light=uniform(V4(1,1,1,1));
    this.garden=new Orchard(stage,uReef);
    const u=this.u={...stage.u,uReef,uSand:uniform(0)};
    const ground=new Mesh(sand(),material('Silt and nacre',vertex,frag,{...u,uSand:uniform(1)}));
    ground.name='Ripples in the bed';
    group.add(ground);
    const shade=material('Reef • fluted basalt',vertex,frag,u);
    this.stacks=ISLES.map((row,index)=>{
      const rock=reefRock(row,shade);
      const near=Math.abs(row[1])<28&&Math.abs(row[2])<24;
      if(near)shadow.register(rock,vertex);
      group.add(rock);
      return {rock,row,near};
    });
  }
  update(f){
    const a=f.reef;
    this.garden.update(f);
    this.group.visible=!!a;
    if(!a)return;
    this.light.value.set(a.glow??1,a.coral??1,a.light??1,a.haze??1);
    for(const {rock,row,near} of this.stacks){
      rock.visible=near||(a.far??1)>0;
      const low=row[8]||this.stage.quality<.47||rock.position.distanceToSquared(f.eye)>33**2;
      rock.geometry=rocks()[row[0]][low?1:0];
    }
  }
}
