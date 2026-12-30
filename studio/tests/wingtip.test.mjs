import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {V} from '../src/core/motion.js';
import {timeline} from '../src/shots/timeline.js';
import {ternFlight,TOUCH} from '../src/shots/homeward.js';
import {SEVER,BEAD} from '../src/shots/residue.js';
import {plumage,tract} from '../src/creatures/coastbird/plumage.js';
import {bindPlumes,wingTip,WingRig} from '../src/creatures/coastbird/armature.js';
import {wetSites} from '../src/creatures/coastbird/herald.js';
import {gate} from '../tools/migration.mjs';
import {quillHull} from '../sim/breach/quill.mjs';

const mesh=bindPlumes(plumage());
test('Load-bearing primaries overlap in the banking close-up without rolling edge-on',()=>{
  const {position:p,uv,aFeather:l,aStation:b}=mesh.attributes;
  const flights=Array.from({length:7},()=>[]);
  for(let i=0;i<p.count;i++)if(l.getX(i)===tract.primary&&l.getY(i)===-1){
    flights[Math.round(10*l.getZ(i))]?.push(i);
  }
  function nearest(list,u,v){
    let pick=-1,err=Infinity;
    for(const j of list){
      const delta=Math.abs(uv.getX(j)-u)+Math.abs(uv.getY(j)-v);
      if(delta<err){err=delta;pick=j;}
    }
    assert.ok(pick>=0&&err<.011);
    return pick;
  }
  const sites=flights.map(list=>[[.79,.5],[.846,.5],[.79,0],[.79,1]].map(q=>nearest(list,...q)));
  const rig=new WingRig(),P=V(),W=V();
  for(let frame=0;frame<=30;frame++){
    const f=timeline(102.95+frame/100),w=f.herald;
    rig.pose(w);
    const screen=i=>{
      rig.world(w,P.fromBufferAttribute(p,i),b.getX(i),W);
      const [x,y]=gate(f,W);
      return [1280*x,(1280/2.32)*y];
    };
    for(const set of sites){
      const [[x,y],[u,v],[a,b],[c,d]]=set.map(screen);
      const width=((u-x)*(d-b)-(v-y)*(c-a))/Math.hypot(u-x,v-y);
      assert.ok(width< -5.9&&width> -14.25,`${f.time} at ${width} px`);
    }
  }
});
test('Both fans retain an upright cross-section down to each tapering shaft',()=>{
  const {position:p,aFeather:l}=mesh.attributes;
  const a=V(),b=V(),c=V();
  const blades=new Set();
  for(let i=0;i<mesh.index.count;i+=3){
    const id=mesh.index.getX(i);
    if(l.getX(id)!==tract.primary||l.getZ(id)>=.79)continue;
    blades.add(l.getY(id)*(1+Math.round(l.getZ(id)*10)));
    a.fromBufferAttribute(p,id);
    b.fromBufferAttribute(p,mesh.index.getX(i+1)).sub(a);
    c.fromBufferAttribute(p,mesh.index.getX(i+2)).sub(a);
    b.cross(c);
    assert.ok(b.lengthSq()>1.e-14);
    assert.ok(b.normalize().y>.68);
  }
  assert.equal(blades.size,16);
});
test('The fine primary barbs keep their winding all the way to the tip',()=>{
  const {position:p,aFeather:l}=mesh.attributes;
  const a=V(),b=V(),c=V();
  let count=0,minimum=Infinity,alignment=Infinity;
  for(let i=0;i<mesh.index.count;i+=3){
    const id=mesh.index.getX(i);
    if(l.getX(id)!==tract.primary||l.getZ(id)<.79)continue;
    count++;
    a.fromBufferAttribute(p,id);
    b.fromBufferAttribute(p,mesh.index.getX(i+1)).sub(a);
    c.fromBufferAttribute(p,mesh.index.getX(i+2)).sub(a);
    b.cross(c);
    minimum=Math.min(minimum,b.length()*.5);
    alignment=Math.min(alignment,b.normalize().y);
  }
  assert.equal(count,82176);
  assert.ok(minimum>1.e-11);
  assert.ok(alignment>.49);
});
test('Each retained pearl has an immersed attachment site and room to move',()=>{
  const low=ternFlight(TOUCH),rig=new WingRig().pose(low,true);
  const sites=wetSites(mesh,low);
  assert.equal(sites.length,38);
  for(const a of sites)assert.ok(rig.world(low,a.p,a.bone).y<-.0001);
  assert.deepEqual(sites,wetSites(mesh,low));
  for(let i=0;i<740;i+=3){
    const w=ternFlight(104.26+i/360);
    rig.pose(w,true);
    const positions=sites.map(a=>rig.world(w,a.p,a.bone));
    let min=Infinity;
    for(let n=0;n<positions.length;n++)for(let k=0;k<n;k++)
      min=Math.min(min,positions[n].distanceTo(positions[k])/(sites[n].r+sites[k].r));
    assert.ok(min>1.01,min);
  }
});
test('The meniscus joins the moving vane to the actual sheared capillary surface',()=>{
  let count=0,maxError=0,maxTip=0,previous=null;
  for(let i=0;i<1200;i++){
    const f=timeline(105.35+i/2100),d=f.dew,l=d.ligament;
    if(!l)continue;
    const {base,span,v,tiltX,tiltZ}=l;
    const s=Math.sqrt(d.stretch);
    const y=base*v.y/d.stretch,x=base*v.x*s-tiltX*y,z=base*v.z*s-tiltZ*y;
    const field=x*x+y*y+z*z-1-d.a*y*(2.5*y*y-1.5)-d.b*(x*x-z*z)-d.c*2*x*z-d.d*y*(x*x-z*z);
    maxError=Math.max(maxError,Math.abs(field));
    const p=d.center.clone().addScaledVector(v,(base+span)*d.radius);
    maxTip=Math.max(maxTip,p.distanceTo(wingTip(f.herald)));
    if(previous)assert.ok(Math.abs(l.span-previous.span)<.013);
    assert.ok(base>.9&&base<1.59&&span>-.202&&l.radius>0);
    previous=l;count++;
  }
  assert.ok(count>1030);
  assert.ok(maxError<1e-11,maxError);
  assert.ok(maxTip<1e-10,maxTip);
});
test('Satellite drops are born at the measured waist, including after a seek',()=>{
  const f=timeline(SEVER),d=f.dew,l=d.ligament;
  assert.equal(l.part,1);
  assert.equal(l.recoil,0);
  const origin=d.center.clone().addScaledVector(l.v,(l.base+.484*l.span)*BEAD);
  const released=t=>{
    const f=timeline(t),points=[];
    f.dew.extras({place(x,y,z,r){if(r>0)points.push([x,y,z,r]);}},f);
    return points;
  };
  const near=released(SEVER+.0001);
  assert.equal(near.length,1);
  const seed=V().fromArray(near[0]);
  assert.ok(seed.distanceTo(origin)<.00011);
  const three=released(SEVER+.026);
  assert.equal(three.length,3);
  timeline(108.3);timeline(104.224);timeline(39);
  assert.deepEqual(released(SEVER+.026),three);
});
test('The three outer primaries still drive the 206 Hz water obstacle through the trough',()=>{
  const {data,dir,right,clock,length}=quillHull();
  const [n,k,start,hz]=data;
  assert.deepEqual([n,k,hz,clock,length],[869,94,206,3.8,50]);
  assert.equal(data.length,4+10*k*n);
  assert.ok(Math.abs(start+.691)<1.e-6);
  assert.ok(Math.abs(dir.dot(right))<1.e-10);
  assert.ok(Math.abs(dir.length()-1)<1.e-10&&Math.abs(right.length()-1)<1.e-10);
  let nadir=Infinity,trough,first=Infinity,last=-Infinity,step=0;
  for(let i=0;i<n;i++){
    const t=start+i/hz;
    for(let j=0;j<k;j++){
      const a=4+10*(i*k+j);
      const y=data[a+1];
      for(let r=3;r<6;r++)assert.ok(data[a+r]>.025&&data[a+r]<.85);
      const norm=Math.hypot(data[a+6],data[a+7],data[a+8],data[a+9]);
      assert.ok(Math.abs(norm-1)<1.e-6);
      if(y<nadir){nadir=y;trough=t;}
      if(y<0){first=Math.min(first,t);last=Math.max(last,t);}
      if(i)step=Math.max(step,Math.abs(data[a+1-10*k]-y));
    }
  }
  assert.ok(Math.abs(trough)<1/hz&&Math.abs(nadir+.403675)<.0003);
  assert.ok(first>-.38&&first<-.36&&last>.51&&last<.54);
  assert.ok(step<.014);
});
