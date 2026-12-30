import {V,PI,TAU,sin,cos,sqrt,abs,profile,mix,cubic,clamp} from '../core/motion.js';
import {grid,attribute,join,shareSeam} from '../core/geometry.js';

// Profile of a juvenile horse mackerel. The tall, laterally compressed
// shoulder tapers into a very fine caudal peduncle. Length is one metre
// before instancing. +X points forward and +Z to the animal's right.
const sections=[
  [-.36,.007,-.007,.002],
  [-.34,.016,-.012,.005],
  [-.297,.017,-.017,.008],
  [-.25,.022,-.021,.011],
  [-.147,.045,-.035,.019],
  [-.042,.069,-.052,.0276],
  [.088,.087,-.072,.0387],
  [.173,.091,-.081,.0443],
  [.248,.085,-.081,.0437],
  [.314,.071,-.0675,.0393],
  [.372,.056,-.046,.0331],
  [.419,.037,-.031,.0214],
  [.466,.017,-.012,.0096],
  [.489,.01,-.005,.005],
  [.498,.004,-.001,.0022],
  [.5,.001,.0009,.00012]
];
const contour=profile(sections);
const outline=[
  [-.354,-.213,.037,.223,.362,.493],
  [-.35,-.277,-.132,.034,.201,.318,.423,.493],
  [-.351,-.289,-.207,-.097,.032,.151,.24,.303,.375,.436,.477,.498],
  [-.356,-.331,-.294,-.271,-.194,-.121,-.053,.021,.098,.148,.208,.243,.269,.291,.325,.357,.38,.414,.437,.46,.476,.489,.496,.5]
];
function point(out,x,angle){
  const [top,bottom,w]=contour(x);
  const height=cos(angle);
  const y=mix(bottom,top,.5+height*(.556-.056*height*height));
  const z=w*sin(angle)*(1.+height*(.063-.079*x));
  return out.set(x,y,z);
}
function sectionZ(x,y){
  const [top,bottom,w]=contour(x);
  const dy=clamp((y-bottom)/(top-bottom)*2-1,-1,1);
  return w*sqrt(1-dy*dy)*(1+dy*.05);
}
function body(level){
  const x=outline[level],nx=x.length-1,ny=[4,6,10,18][level];
  const g=grid(nx,ny,(p,u,v,i)=>point(p,x[i],v*TAU),true);
  const a=V(),b=V(),c=V(),d=V();
  const normal=g.attributes.normal;
  // Independent of tessellation, so the curved specular stripe survives
  // at long range, even on the very coarsest cross sections.
  for(let j=0;j<=ny;j++){
    const theta=j*TAU/ny;
    for(let i=0;i<=nx;i++){
      const at=x[i];
      point(a,at+.0009,theta).sub(point(b,at-.0009,theta));
      point(c,at,theta+.00219).sub(point(d,at,theta-.00219));
      c.cross(a).normalize();
      normal.setXYZ(j*(nx+1)+i,c.x,c.y,c.z);
    }
  }
  return annotate(g,0);
}
function annotate(g,id){
  const n=g.attributes.position.count;
  attribute(g,'aTissue',new Float32Array(n).fill(id),1);
  return g;
}
function fin(w,h,side,id,evaluate){
  const part=grid(w,h,(p,u,v)=>evaluate(p,u,v,side),side<0);
  return annotate(part,id);
}
function caudal(p,u,v,s){
  const baseX=-.299-.052*u;
  const edgeX=-.501+.108*u+.034*sin(u*PI);
  const baseY=.0151-.0161*u;
  const edgeY=.118*Math.pow(1-u,1.31);
  const x=mix(baseX,edgeX,v)-.023*v*(1-v);
  const y=s*(mix(baseY,edgeY,v)+.013*v*(1-v)*(1-u));
  return p.set(x,y,.0062*v*v*sin(2.613*u-.791)*s*(1.-u));
}
function median(p,u,v,s,a,b,h,sweep){
  const x=mix(a,b,u);
  const k=contour(x)[s===1?0:1];
  const tip=mix(a-sweep,b-.008,u);
  const y=k+s*(-.0054+h*v*(.093+.907*(1-u)**1.58));
  return p.set(mix(x,tip,v),y,.012*sin(u*3+.21)*v);
}
function pectoral(p,u,v,s){
  let x=mix(.254,.217,u),y=mix(-.004,-.028,u);
  const w=sectionZ(x,y);
  x+=v*(-.194+.047*u)-.013*v*(1.-v);
  y+=v*(.032+.019*u)-.011*sin(v*PI)*(1.-.179*u);
  return p.set(x,y,s*(w-.0031+.0438*v-.0041*u*v+.009*sin(v*PI)));
}
function pelvic(p,u,v,s){
  const x=.162-.048*u-.099*v;
  const y=-.066-.021*v-.009*u;
  return p.set(x,y,s*(.019+.023*v-.01*u));
}
function eye(p,u,v,s){
  const angle=u*TAU;
  const r=.0244*(.004+.996*v);
  const x=.3772+r*cos(angle),y=.0122+r*sin(angle);
  const z=sectionZ(x,y)+.0011+.0083*(1.-v*v);
  return p.set(x,y,s*z);
}
export function pilchard(level){
  const a=[body(level)];
  for(const s of [-1,1]){
    a.push(fin([2,3,5,9][level],[1,1,2,4][level],s,1,caudal));
    if(level>0){
      a.push(fin(level===1?1:level===2?3:7,level===3?2:1,s,3,pectoral));
    }
    if(level>1){
      a.push(fin(level===3?5:2,level===3?2:1,s,2,(p,u,v,t)=>median(p,u,v,t,-.039,-.257,t===1?.032:.026,.074)));
      a.push(fin(level===3?3:1,1,s,3,pelvic));
    }
    if(level===3)a.push(fin(14,4,s,4,eye));
  }
  a.push(fin([1,2,4,8][level],level===3?3:1,1,2,(p,u,v,s)=>median(p,u,v,s,.16,.027,.056,.077)));
  return join(a);
}
