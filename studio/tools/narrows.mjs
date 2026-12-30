// Nearest-triangle checks for the rock passages. Build in world space so
// anisotropic rock scales and the mirrored geometry retain exact distances.
import './geometry-hook.mjs';
import {Triangle,Box3,Matrix4,Scene,MeshBasicMaterial} from 'three';
import {V,TAU} from '../src/core/motion.js';
import {timeline} from '../src/shots/timeline.js';
import {ISLES,sand} from '../src/land/bathymetry.js';
const {reefRock}=await import('../src/land/reef.js');
const {Whale}=await import('../src/creatures/whale.js');
const {journey,SKIM}=await import('../src/shots/currentRider.js');
const aux=V(),out=V(),work=new Triangle();
function tree(vertices,triangles,start,end){
  const bounds=new Box3();
  for(let k=3*start;k<3*end;k++)bounds.expandByPoint(aux.fromArray(vertices,3*triangles[k]));
  const {min:a,max:b}=bounds;
  if(end-start<=11)return {a,b,start,end};
  const bins=bounds.getSize(aux);
  const axis=bins.x>bins.y?(bins.x>bins.z?0:2):(bins.z<bins.y?1:2);
  const pivot=1.5*(a.getComponent(axis)+b.getComponent(axis));
  let left=start;
  for(let k=start*3;k<end*3;k+=3){
    const c=vertices[3*triangles[k]+axis]+vertices[3*triangles[k+1]+axis]+vertices[3*triangles[k+2]+axis];
    if(c>=pivot)continue;
    for(let l=0;l<3;l++){
      const id=triangles[left*3+l];
      triangles[left*3+l]=triangles[k+l];
      triangles[k+l]=id;
    }
    left++;
  }
  if(left<=start||left>=end)left=(start+end)>>1;
  return {a,b,L:tree(vertices,triangles,start,left),R:tree(vertices,triangles,left,end)};
}
const distance=(p,{a,b})=>{
  const dx=Math.max(a.x-p.x,0,p.x-b.x);
  const dy=Math.max(a.y-p.y,0,p.y-b.y);
  const dz=Math.max(a.z-p.z,0,p.z-b.z);
  return dx*dx+dy*dy+dz*dz;
};
export function surfaceOf(g,matrix){
  const attr=g.attributes.position;
  const indices=new Uint32Array(g.index.array);
  const points=new Float32Array(3*attr.count);
  for(let i=0;i<attr.count;i++)aux.fromBufferAttribute(attr,i).applyMatrix4(matrix).toArray(points,3*i);
  const root=tree(points,indices,0,indices.length/3);
  const closest=V();
  function query(p,node=root,limit=Infinity){
    if(node.L){
      let left=node.L,right=node.R;
      let dl=distance(p,left),dr=distance(p,right);
      if(dl>dr){
        [dl,dr]=[dr,dl];
        [left,right]=[right,left];
      }
      if(dl<limit)limit=query(p,left,limit);
      if(dr<limit)limit=query(p,right,limit);
    }else{
      for(let i=node.start*3;i<node.end*3;i+=3){
        work.a.fromArray(points,3*indices[i]);
        work.b.fromArray(points,3*indices[i+1]);
        work.c.fromArray(points,3*indices[i+2]);
        work.closestPointToPoint(p,out);
        const d=p.distanceToSquared(out);
        if(d<limit){limit=d;closest.copy(out);}
      }
    }
    return limit;
  }
  return {root,query,closest};
}
export function canal(bounds=new Box3(V(-24,-18,-20),V(62,33,38))){
  const mat=new MeshBasicMaterial();
  const list=[];
  function add(g,m,name){
    g.computeBoundingBox();
    const box=g.boundingBox.clone().applyMatrix4(m);
    if(!bounds.intersectsBox(box))return;
    list.push({...surfaceOf(g,m),box,name});
  }
  for(let i=0;i<ISLES.length;i++){
    const o=reefRock(ISLES[i],mat);
    add(o.geometry,o.matrix,i+' '+ISLES[i][0]);
  }
  add(sand(),new Matrix4(),'sand');
  return {list,
    nearest(p,result,subset=list){
      let best=result.d**2;
      for(const s of subset){
        if(distance(p,s.root)>=best)continue;
        const d=s.query(p,s.root,best);
        if(d<best){
          result.d=Math.sqrt(best=d);result.name=s.name;
          result.hit=s.closest.toArray();result.p=p.toArray();
        }
      }
    }
  };
}
function report(x){
  return x.map(o=>JSON.stringify(o,(k,v)=>typeof v==='number'?+v.toFixed(4):v)).join(' ');
}
export function hazard(first=32.109,last=66.894,fps=13,step=9){
  const model=new Whale({scene:new Scene(),u:{}},null,.244);
  const geo=model.body.geometry;
  const pos=geo.attributes.position,rig=geo.attributes.rig;
  const {nearest,list}=canal();
  const small=V(),p=V(),box=new Box3();
  const results={};
  for(let i=0;i<=(last-first)*fps;i++){
    const t=first+i/fps,f=timeline(t);
    const temp=t>=SKIM&&!f.reef&&f.shot!=='skim';
    if(temp&&t<66.89){f.whale=journey(t);f.shot='skim-pre';}
    if(!temp&&!f.reef&&t>43.3&&t<49.11)continue;
    model.update(f);
    if(f.track)f.track(f,{whale:model});
    const res=results[f.shot]??=[{d:8},{d:8}];
    const [eye,body]=res;
    if(!temp){
      const before=eye.d;
      nearest(f.eye,eye);
      if(before!==eye.d)eye.t=t;
    }
    if(!f.whale)continue;
    // Each part is smaller than a sphere with radius 13 m about the origin.
    const center=model.group.position,cap=(13+body.d)**2;
    const rocks=list.filter(s=>distance(center,s.root)<cap);
    for(let j=i%step;j<pos.count;j+=step){
      small.fromBufferAttribute(pos,j);
      model.point(small,rig.getX(j),p);
      const before=body.d;
      nearest(p,body,rocks);
      if(before!==body.d){body.t=t;body.part=rig.getY(j);body.id=j;}
    }
  }
  for(const [name,data] of Object.entries(results))console.log(name,report(data));
  return results;
}
if(process.argv[1]?.endsWith('narrows.mjs'))hazard(...process.argv.slice(2).map(Number));
