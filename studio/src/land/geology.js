import {gunzipSync} from 'fflate';
import {BufferGeometry,BufferAttribute,Matrix4} from 'three';
import {V,clamp,mix} from '../core/motion.js';
import {attribute} from '../core/geometry.js';
import deposit from '../assets/skerries.bin';

const names=['sickle','rift','fin','vault','blade','shoulder'];
let strata;
export function unpackRock(raw){
  const source=new DataView(raw.buffer,raw.byteOffset,raw.byteLength);
  const head=i=>source.getUint32(i,true);
  if(head(0)!==0x4b434f52||head(4)!==1||head(8)!==names.length||head(12)!==2)
    throw Error('岩体网格版本不匹配');
  function delta(base,count,component,j){
    const i=component*count+j;
    const n=raw[base+i]+256*raw[base+i+3*count];
    return (n>>>1)^-(n&1);
  }
  let offset=16;
  function extract(){
    const n=head(offset),m=head(offset+4),bytes=head(offset+8);
    offset+=12;
    const p=offset,a=p+6*n,t=a+4*n;
    const vertices=new Float32Array(3*n),normals=new Float32Array(3*n),exposure=new Uint8Array(2*n);
    let x=0,y=0,z=0;
    for(let i=0;i<n;i++){
      x+=delta(p,n,0,i);y+=delta(p,n,1,i);z+=delta(p,n,2,i);
      vertices[3*i]=x/128;vertices[3*i+1]=y/128;vertices[3*i+2]=z/128;
      let u=raw[a+i]/127.5-1,v=raw[a+n+i]/127.5-1;
      const w=1-Math.abs(u)-Math.abs(v);
      if(w<0){
        const old=u;
        u=(1-Math.abs(v))*Math.sign(u);
        v=(1-Math.abs(old))*Math.sign(v);
      }
      const len=Math.hypot(u,v,w)||1;
      normals[3*i]=u/len;
      normals[3*i+1]=v/len;
      normals[3*i+2]=w/len;
      exposure[2*i]=raw[a+n*2+i];exposure[2*i+1]=raw[a+n*3+i];
    }
    const index=n>65535?new Uint32Array(3*m):new Uint16Array(3*m);
    let base=0;
    for(let i=0;i<m;i++){
      base+=delta(t,m,0,i);
      index[i*3]=base;
      index[i*3+1]=base+delta(t,m,1,i);
      index[i*3+2]=base+delta(t,m,2,i);
    }
    const g=new BufferGeometry();
    g.setIndex(new BufferAttribute(index,1));
    attribute(g,'position',vertices,3);
    attribute(g,'normal',normals,3);
    attribute(g,'aWeathering',exposure,2,false,true);
    offset+=bytes;
    g.computeBoundingSphere();
    return g;
  }
  const library={};
  for(const name of names)library[name]=[extract(),extract()];
  if(offset!==raw.length)throw Error('岩层数据不完整');
  return library;
}
export function rocks(){
  return strata??=unpackRock(gunzipSync(deposit));
}
