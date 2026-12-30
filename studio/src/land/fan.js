import {gunzipSync} from 'fflate';
import {BufferGeometry,BufferAttribute} from 'three';
import {V,Y,Z,TAU,cos,sin,abs,min,max,mix,sqrt,prng} from '../core/motion.js';
import {attribute} from '../core/geometry.js';
import cable from '../assets/fans.bin';
import survey from '../assets/settlement.bin';

export const settlement=new Float32Array(survey.buffer,survey.byteOffset,survey.length/4);
export function skeletons(source=cable){
  const a=gunzipSync(source);
  const [id,n]=new Uint32Array(a.buffer,a.byteOffset,2);
  if(id!==0x46414e53||n>32)throw Error('海扇数据版本有误');
  const raw=new Int16Array(a.buffer,a.byteOffset);
  const data=[];
  let ix=4;
  for(let j=0;j<n;j++){
    const count=raw[ix++],links=raw[ix++],kind=raw[ix++],seed=raw[ix++];
    const nodes=[],edges=[];
    for(let i=0;i<count;i++){
      const p=V(raw[ix++],raw[ix++],raw[ix++]).divideScalar(15800);
      const r=(raw[ix++]&65535)/1e6,parent=raw[ix++];
      const entry={p,r,parent,children:[],tip:0};
      if(parent>=0){
        if(parent>=nodes.length)throw Error('分枝顺序有误');
        nodes[parent].children.push(i);
        edges.push([parent,i,1]);
      }
      nodes.push(entry);
    }
    for(let k=0;k<links;k++)edges.push([raw[ix++],raw[ix++],.787]);
    for(let i=count-1;i>=0;i--){
      const node=nodes[i];
      if(!node.children.length)node.tip=1;
      else{
        const nearest=max(...node.children.map(j=>nodes[j].tip));
        node.tip=nearest*.618;
      }
    }
    data.push({nodes,edges,kind,seed});
  }
  if(ix!==raw.length)throw Error('海扇总长度有误');
  return data;
}

// Sweep a tapering tube along each vein. The distant level uses flat
// ruled ribbons with a view-dependent normal and subpixel coverage.
export function coralMesh(skeleton,round){
  const {nodes,edges,kind,seed}=skeleton;
  const ring=round?5:2;
  const count=edges.length*ring*2;
  const position=new Float32Array(count*3),direction=new Float32Array(count*3);
  const bio=new Float32Array(count*4);
  const index=count>65535?new Uint32Array(edges.length*(round?ring:1)*6):new Uint16Array(edges.length*(round?ring:1)*6);
  const axis=V(),u=V(),v=V(),dir=V(),p=V(),q=V(),rng=prng(seed);
  let a=0,b=0;
  for(const [from,to,k] of edges){
    const begin=nodes[from],end=nodes[to];
    axis.subVectors(end.p,begin.p).normalize();
    u.crossVectors(axis,abs(axis.z)<.94?Z:Y).normalize();v.crossVectors(u,axis);
    const twist=rng(-.29,.29);
    const r0=min(begin.r,end.r*1.124)*k,r1=end.r*k;
    const nutrient=rng(.247,1.);
    for(let endIndex=0;endIndex<2;endIndex++){
      const node=endIndex?end:begin;
      const radius=endIndex?r1:r0;
      const point=endIndex?q:p;
      point.copy(node.p).addScaledVector(axis,(endIndex?.427:-.58)*radius);
      for(let j=0;j<ring;j++){
        if(round){
          const angle=TAU*j/ring+twist;
          dir.copy(u).multiplyScalar(cos(angle)).addScaledVector(v,sin(angle));
        }else dir.copy(axis);
        const f=a+endIndex*ring+j;
        point.toArray(position,f*3);
        dir.toArray(direction,f*3);
        bio[4*f]=radius;
        bio[4*f+1]=round?0:2*j-1;
        bio[4*f+2]=node.tip;
        bio[4*f+3]=nutrient;
      }
    }
    for(let j=0;j<(round?ring:1);j++){
      const p=a+j,q=a+(j+1)%ring;
      index[b++]=p;index[b++]=p+ring;index[b++]=q;
      index[b++]=q;index[b++]=p+ring;index[b++]=q+ring;
    }
    a+=2*ring;
  }
  const geom=new BufferGeometry();
  attribute(geom,'position',position,3);
  attribute(geom,'normal',direction,3);
  attribute(geom,'aVein',bio,4);
  geom.setIndex(new BufferAttribute(index,1));
  return geom;
}
