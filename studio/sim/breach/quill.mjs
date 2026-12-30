// A second FLIP domain at feather scale, in the moving tangent frame at
// the trough of the dive. SI metres times 50, physical seconds times
// 23.75. Match the 6.25:1 stretch of the film around the contact beat.
import '../../tools/geometry-hook.mjs';
import {V,Y,fromBasis,PI,sin,abs,cubic,prng} from '../../src/core/motion.js';
const {ternFlight,TOUCH}=await import('../../src/shots/homeward.js');
import {wingTip,WingRig,address} from '../../src/creatures/coastbird/armature.js';
import {tract,primaries} from '../../src/creatures/coastbird/plumage.js';
import {writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';

export function quillHull(thickness=1.29){
  if(!Number.isFinite(thickness)||thickness<=0)throw RangeError('Positive hull thickness required');
  // Use a smooth contact envelope. The terminal barbs and notches in the
  // photographic mesh are much smaller than the pressure-grid spacing.
  // Sample both edges and the shaft at the original 48 uniform stations.
  // This keeps the physical obstacle independent of visual tessellation.
  const rig=new WingRig(),groups=new Map(),rng=prng(147923);
  for(let i=0;i<primaries.length;i++){
    const salt=rng();
    if(i<8)continue;
    const [z,x,b,a,width,h]=primaries[i],section=i/(primaries.length-1);
    const start=V(x,.0161-.006*section,z);
    const delta=V(a,h,b).sub(start);
    const norm=1./Math.hypot(delta.x,delta.z);
    const lateral=V(delta.z*norm,0,-delta.x*norm);
    const rows=[];
    for(const r of [-1,0,1]){
      const points=[];
      for(let k=0;k<=48;k++){
        const u=k/48;
        const dome=Math.pow(Math.max(.000004,1.-Math.pow(u,2.37)),.362+.125*section);
        const shape=dome*(.48+.52*cubic(.0,.22,u))*(.89+.22*u);
        const edge=.5*width*r*shape*(1.-.224*r);
        const arch=sin(PI*u);
        const bend=arch*(.012+.021*section)*(1.-.48*u);
        const p=start.clone().addScaledVector(delta,u).addScaledVector(lateral,edge+bend);
        const shaft=r===0?.00288:0.;
        p.y+=(.011+.006*section)*arch+(-.0037*r*(.49+u)+shaft)*dome
             +.00027*arch*abs(r)*sin(u*25.+salt*31.);
        p.x+=.011*section*arch;
        p.set(Math.fround(p.x),Math.fround(p.y),Math.fround(-p.z));
        points.push({p,joint:Math.fround(address(p,tract.primary,-1))});
      }
      rows.push(points);
    }
    groups.set(i,rows);
  }
  const centre=wingTip(ternFlight(TOUCH));centre.y=0;
  const dir=wingTip(ternFlight(TOUCH+.002)).sub(wingTip(ternFlight(TOUCH-.002)));
  dir.y=0;dir.normalize();
  const right=V().crossVectors(dir,Y);
  const length=50,clock=3.8;
  const local=p=>V(p.dot(dir),p.y,p.dot(right)).multiplyScalar(length);
  function point(w,rows,u,v){
    const i=Math.min(47,Math.floor(u*48));
    const line=rows[v/5];
    const vertex=k=>rig.world(w,line[k].p,line[k].joint);
    return local(vertex(i).lerp(vertex(i+1),u*48-i).sub(centre));
  }
  const rows=[[8,26],[9,38],[10,30]];
  const cells=rows.reduce((sum,c)=>sum+c[1],0);
  const rate=206,t0=-.691,t1=3.52,count=1+Math.ceil((t1-t0)*rate);
  const data=new Float32Array(4+count*cells*10);
  data.set([count,cells,t0,rate]);
  let off=4;
  for(let i=0;i<count;i++){
    const t=TOUCH+(t0+i/rate)/clock;
    const w=ternFlight(t);rig.pose(w);
    for(const [row,N] of rows){
      const indices=groups.get(row);
      const get=(u,v)=>point(w,indices,u,v);
      for(let k=0;k<N;k++){
        const u0=1.-.118*(k+1)/N,u1=1.-.118*k/N;
        const u=.5*(u0+u1);
        const a=get(u,0),b=get(u,10),c=get(u1,5),d=get(u0,5);
        const pos=a.clone().lerp(b,.5).lerp(get(u,5),.29);
        const F=c.clone().sub(d).normalize(),Z=b.clone().sub(a).normalize();
        const H=V().crossVectors(Z,F).normalize();
        Z.crossVectors(F,H).normalize();
        const orient=fromBasis(F,H,Z);
        const r=V(.94*c.distanceTo(d),thickness*.05*(.86+1.86*(1.-u)),.516*b.distanceTo(a));
        pos.toArray(data,off);r.toArray(data,off+3);orient.toArray(data,off+6);off+=10;
      }
    }
  }
  if(off!==data.length||!data.every(Number.isFinite))throw Error('Contour export failed');
  return {data,centre,dir,right,cells,rate,t0,count,length,clock,thickness};
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const {data,...report}=quillHull(Number(process.argv[3]||1.29));
  writeFileSync(process.argv[2]||'qa/tmp/quill/tip.hull',new Uint8Array(data.buffer));
  console.log(JSON.stringify(report));
}
