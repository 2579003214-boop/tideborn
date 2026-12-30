import './geometry-hook.mjs';
const {timeline}=await import('../src/shots/timeline.js');
const {Plume}=await import('../src/sea/entrainment.js');
const {bump,gauss,cubic}=await import('../src/core/motion.js');
const plume=new Plume();
const samples=[];
const from=+(process.argv[2]||.146),until=+(process.argv[3]||.678);
for(let s=from;s<until;s+=1/240){
  const f=timeline(s+18.35),p=f.eye,q=f.ember;
  const data=[];
  const radius=f.bubbles.volume;
  plume.draw({place(x,y,z,r){
    const dx=x-p.x,dy=y-p.y,dz=z-p.z;
    if(dy>.145||dy<-.41||Math.abs(dx)>.333 ||Math.abs(dz)>.32||r<.00052)return;
    data.push(x,y,z,r*radius);
  }},s);
  samples.push({s,p,q,near:f.near,data:Float32Array.from(data)});
}
function rate(u,verbose=false){
  const [ox,oz,t,r]=u;
  let cost=0,peak=0,peakT=0,peakAxis=0,axisT=0,cover=0;
  for(const {s,p,q,data,near} of samples){
    const k=bump(.11,.239,.575,.751,s)*gauss(s,t,r);
    const a=p.x+k*ox,b=p.y,c=p.z+k*oz;
    let dx=q.x-a,dy=q.y-b,dz=q.z-c,scale=1/Math.sqrt(dx*dx+dy*dy+dz*dz);
    dx*=scale;dy*=scale;dz*=scale;
    let covers=false;
    for(let i=0;i<data.length;i+=4){
      const x=data[i]-a,y=data[i+1]-b,z=data[i+2]-c,R=data[i+3];
      let proj=x*dx+y*dy+z*dz;
      if(proj<2.38*R+near)continue;
      const h=x*x+y*y+z*z-proj*proj;
      if(h>proj*proj*.83)continue;
      const sep=Math.sqrt(Math.max(.0,h))/proj;
      const r=R/proj;
      const fade=cubic(R*2.38+near,R*7.4+near,proj);
      const effective=r*fade;
      if(effective>peak){peak=effective;peakT=s;}
      if(sep<r+.021 && r>.006){covers=true;if(effective>peakAxis){peakAxis=effective;axisT=s;}}
      const severity=effective*effective;
      cost+=severity*(.33+7*cubic(.114,-.01,sep-r))*(r>.042?1.42:.53);
    }
    if(covers)cover++;
  }
  if(verbose)console.log('offset, width',u,'peak',peak,peakT,'axis',peakAxis,axisT,'eclipses',cover,'area',cost);
  return cost+peak*.14+peakAxis*.65+1.046*(ox*ox+oz*oz)+.027*(t-.405)**2;
}
const scan=process.argv.includes('scan');
rate([0,0,.405,.19],true);
if(scan){
  const options=[];
  for(let x=-6;x<=6;x++)for(let z=-5;z<=5;z++){
    const v=[.012*x,.012*z,.41,.162];
    options.push({v,e:rate(v)});
  }
  for(const {v} of options.sort((a,b)=>a.e-b.e).slice(0,3))rate(v,true);
  let best=options[0].v,loss=rate(best);
  for(let h=.006;h>.0006;h*=.53)for(let n=0;n<2;n++){
    const a=best;
    for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)for(let k=-1;k<=1;k++)for(let l=-1;l<=1;l++){
      const v=[a[0]+i*h,a[1]+j*h,a[2]+k*h*2,a[3]+l*h*2];
      const score=rate(v);
      if(score<loss){best=v;loss=score;}
    }
  }
  rate(best,true);
}
