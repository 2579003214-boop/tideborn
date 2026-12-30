import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {V4} from '../src/core/motion.js';
import {timeline} from '../src/shots/timeline.js';
import {DIVE} from '../src/shots/impact.js';
import {Parcels,STRIDE} from '../src/sea/parcelData.js';
import {FloodField} from '../src/sea/flood.js';
import {Comb} from '../src/sea/comb.js';
import {ResidualWaves} from '../src/sea/echo.js';
import {Meridian} from '../src/sea/meridian.js';
import {scalarVolume} from '../src/core/textures.js';
import calm from '../src/assets/hush.bin';

test('Pairing X samples preserves every byte of the large distance fields',()=>{
  for(const field of [new Meridian(),new Meridian(calm)]){
    const {image}=scalarVolume(field.volume,field.u,field.v,field.m,true);
    assert.equal(image.data,field.volume);
    assert.equal(2*image.width,field.u);
    assert.ok(Math.max(image.width,image.height,image.depth)<=256);
  }
  const single=new Comb(),dual=new Comb(undefined,256);
  assert.equal(dual.texture.image.width,256);
  assert.equal(dual.texture.image.data,dual.target);
  assert.throws(()=>scalarVolume(new Uint8Array(18),3,3,2,true));
  for(const t of [.052,.119,2.716,1.253,-.362,2.197]){
    assert.equal(single.sample(t),dual.sample(t));
    assert.deepEqual(single.target,dual.target);
  }
});

test('Both sides of the submerging entrance pupil use one clock',()=>{
  const start=DIVE-.173;
  assert.ok(!timeline(start-.00001).ingress);
  assert.ok(!timeline(DIVE).ingress);
  let entry=0,prior=null;
  for(let i=1;i<980;i++){
    const t=start+.173*i/980,f=timeline(t);
    assert.ok(f.ingress&&f.ingress.time===t);
    assert.ok(f.ingress.shot==='plunge'&&!f.ingress.ingress);
    assert.ok(f.crown.entry>entry&&f.crown.entry<1);
    assert.ok(f.ingress.eye.distanceTo(f.ingress.at)>f.ingress.near*90);
    if(prior)assert.ok(prior.distanceTo(f.ingress.eye)<.00038);
    prior=f.ingress.eye;entry=f.crown.entry;
  }
  const a=timeline(DIVE-1e-7),b=timeline(DIVE);
  for(const k of ['exposure','bloom','threshold','contrast','vignette','distort'])
    assert.ok(Math.abs(a[k]-b[k])<1e-6);
  assert.ok(a.ingress.eye.distanceTo(b.eye)<.000001);
  assert.ok(a.ingress.at.distanceTo(b.at)<.000001);
});
test('Breach parcels decode into contiguous texel strips with bounded velocity',()=>{
  const a=new Parcels(),{tracks,xyz}=a;
  assert.equal(a.num,69913);
  assert.equal(a.samples,1876735);
  assert.equal(a.texture.image.width,STRIDE);
  assert.equal(a.texture.internalFormat,'RGBA16I');
  let cursor=0,high=0,peakV2=0,energy=0;
  for(let i=0;i<tracks.length;i+=4){
    const k=tracks[i],start=tracks[i+1],count=tracks[i+2];
    assert.equal(tracks[i+3],i/4);
    assert.equal(k,cursor);
    assert.ok(count>=3&&start+count-1<=a.last);
    cursor+=count;
    for(let j=k*4;j<4*cursor;j+=4){
      high=Math.max(high,xyz[j+1]);
      if(j===k*4)continue;
      const d2=(xyz[j]-xyz[j-4])**2+(xyz[j+1]-xyz[j-3])**2+(xyz[j+2]-xyz[j-2])**2;
      peakV2=Math.max(peakV2,d2);energy+=d2;
    }
  }
  assert.equal(cursor,a.samples);
  const speed=Math.sqrt(peakV2)/a.grid/a.step;
  const rms=Math.sqrt(energy/(cursor-a.num))/a.grid/a.step;
  assert.ok(speed<24.71&&speed>24.6,speed);
  assert.ok(rms>7&&rms<7.11,rms);
  assert.ok(high/a.grid>15.0&&high/a.grid<15.12);
});
test('The active spray set includes the delayed tails and survives arbitrary seeks',()=>{
  const a=new Parcels();
  const at=t=>{a.select(t);return a.visible.slice(0,4*a.count);};
  for(const t of [.391,1.286,2.561,-.051,3.51]){
    const set=at(t);
    assert.ok(!a.select(t));
    const cut=Math.floor((t-a.start)/a.step);
    let n=0;
    for(let i=0;i<a.tracks.length;i+=4){
      const birth=a.tracks[i+1],last=birth+a.tracks[i+2];
      if(cut+1>=birth&&cut<=last+19){assert.equal(set[4*n+3],a.tracks[i+3]);n++;}
    }
    assert.equal(n*4,set.length);
    at(t-1.117);at(t+2.416);
    assert.deepEqual(at(t),set);
  }
  assert.equal(at(a.start-1).length,0);
  assert.equal(at(a.end+2).length,0);
});
test('Connected wake and detached spray use a common physical time domain',()=>{
  const a=new Parcels(),b=new FloodField(),v=V4();
  assert.deepEqual([b.n,b.m,b.k],[208,160,112]);
  assert.deepEqual(b.bounds.toArray(),[-10,-10,26,20]);
  assert.ok(Math.abs(b.start-a.start)<1.e-6&&Math.abs(b.end-a.end)<1.e-6);
  let before=-100,peak=0,height=0,low=255;
  for(let i=0;i<b.records.length;i+=2){
    peak=Math.max(peak,b.records[i+1]);
    height=Math.max(height,b.records[i]);
    low=Math.min(low,b.records[i]);
  }
  assert.ok(peak>200&&height<255&&height>=240&&low>2&&low<53);
  let weight=0,retired=false;
  for(let j=0;j<819;j++){
    const f=timeline(77.464+j/60);
    b.set(f,v);
    if(!f.breach){
      assert.ok(before>3.88&&weight<.002);
      assert.equal(v.x,0);
      retired=true;
      continue;
    }
    assert.equal(retired,false);
    const t=f.breach.time;
    assert.ok(v.x>=0&&v.x<=1);
    assert.ok(v.y>=.5/b.k&&v.y<=1.-.5/b.k+1.e-9);
    assert.equal(v.z,t);
    assert.ok(t>before);
    if(v.x===1)assert.ok(Math.abs((v.y*b.k-.5)*b.step+b.start-t)<1.e-6);
    before=t;weight=v.x;
  }
  assert.ok(retired);
  b.set(timeline(91.98),v);
  assert.deepEqual(v.toArray(),[0,0,0,0]);
});
test('The feather field uses two alternating, correctly bounded 3D slices',()=>{
  const s=new Comb();
  assert.ok(s.x>=368&&s.x<=512&&s.y*s.z>2500&&s.n>170);
  assert.equal(s.target.length,2*s.len);
  assert.equal(s.texture.image.depth,s.z*2);
  assert.ok(s.start<-.5&&s.end>3.394);
  let min=Infinity,top=0,starts=0;
  for(let i=0;i<s.n;i++){
    let from=s.index[i],end=s.index[i+1],last=0;
    while(from<end){
      const p=s.data,k=from;
      const begin=p[k]|(p[k+1]<<8)|(p[k+2]<<16)|(p[k+3]<<24);
      const n=p[k+4]+256*p[k+5];
      assert.ok(begin>=last&&n&&begin+n<=s.len);
      last=begin+n;starts++;from+=6+n;
    }
    assert.equal(from,end);
    top=Math.max(top,end-s.index[i]);min=Math.min(min,end-s.index[i]);
  }
  assert.ok(starts>1000&&top>5*min);
  for(const i of [4,41,72,81,s.n-2]){
    const time=s.start+(i+.251)*s.dt;
    const blend=s.sample(time);
    assert.ok(Math.abs((i%2?1-blend:blend)-.251)<.00001);
    assert.equal(s.which[i%2],i);
    assert.equal(s.which[(i+1)%2],i+1);
    const pair=s.target.slice();
    s.sample(s.start+6*s.dt);s.sample(s.end);
    s.sample(time);
    assert.deepEqual(s.target,pair);
  }
});
test('The last drop retains its volume through the crater and capillary recoil',()=>{
  const m=new Meridian(calm),line=new Float32Array(m.n*4);
  assert.equal(m.n,769);assert.equal(m.m,250);
  let min=1,max=0,deep=0,h=0,err=0;
  for(let j=0;j<=4*(m.m-1);j++){
    m.trace(m.start+j*m.step/4,line);
    let volume=0;
    assert.equal(line[0],0);
    for(let i=4;i<line.length;i+=4){
      const dx=line[i]-line[i-4],dy=line[i+1]-line[i-3];
      const d=Math.sqrt(dx*dx+dy*dy);
      min=Math.min(min,d);max=Math.max(max,d);
      deep=Math.min(deep,line[i+1]);h=Math.max(h,line[i+1]);
      volume+=Math.PI*(line[i]*line[i+1]+line[i-4]*line[i-3])*dx;
    }
    err=Math.max(err,Math.abs(volume-4*Math.PI/3));
  }
  assert.ok(err<.007,err);
  assert.ok(max<.027&&min>.00005);
  assert.ok(deep< -1.675&&h>2.04);
});
test('The outgoing capillary waves have radial slopes, a quiet axis and decaying energy',()=>{
  const e=new ResidualWaves(),{n,m,field}=e;
  const step=e.extent/(n-1);
  let top=0,error=0,weight=0,first=0,last=0;
  for(let j=0;j<m;j++){
    let energy=0;
    assert.equal(field[j*n*2+1],0);
    for(let i=1;i<n-1;i++){
      const k=(j*n+i)*2;
      const slope=(field[k+2]-field[k-2])/(2*step);
      const d=Math.abs(slope-field[k+1]);
      top=Math.max(top,d);error+=d*d;weight++;
      energy+=i*(field[k]**2+field[k+1]**2);
    }
    if(j===0)first=energy;
    if(j%55===0){
      if(j>0)assert.ok(energy<last);
      last=energy;
    }
  }
  assert.ok(top<.0041&&Math.sqrt(error/weight)<.00007);
  assert.ok(last<.25*first);
  const shape=new Meridian(calm),profile=new Float32Array(shape.n*4);
  let worst=0;
  for(let j=0;j<=60;j++){
    const f=timeline(109.06+j/120),calm=f.sea.after;
    if(!f.crown||calm.alpha<.0001)continue;
    assert.equal(f.crown.origin,calm.origin);
    assert.equal(f.crown.time,calm.age);
    assert.ok(Math.abs(f.crown.opacity+calm.alpha-1)<1.e-8);
    const t=(calm.age-e.start)/(e.end-e.start)*(e.m-1),a=Math.floor(t);
    shape.trace(calm.age,profile);
    let diff=0,mass=0,k=0;
    for(let i=0;i<n;i++){
      const r=i*step;if(r>6.86)break;
      while(k<profile.length-8&&profile[k+4]<r)k+=4;
      const h=profile[k+1]+(profile[k+5]-profile[k+1])*(r-profile[k])/(profile[k+4]-profile[k]);
      const x=(a*n+i)*2,y=field[x]+(t-a)*(field[x+2*n]-field[x]);
      diff+=r*(h-y)**2;mass+=r;
    }
    worst=Math.max(worst,calm.radius*Math.sqrt(diff/mass));
  }
  assert.ok(worst>.0001&&worst<.00025,worst);
});
