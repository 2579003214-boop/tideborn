import {V,PI,TAU,sin,cos,sqrt,abs,min,max,mix,clamp,cubic,profile,prng} from '../../core/motion.js';
import {attribute,grid,join,shareSeam,sweep} from '../../core/geometry.js';

export const tract={body:0,foil:1,primary:2,secondary:3,mantle:4,lining:5,
  tail:6,leg:7,iris:8,socket:9,bill:10,lip:11,nape:12,nostril:13,hock:14};
const bird=tract;
function mark(mesh,kind,side=0,index=0,tone=.5){
  const n=mesh.attributes.position.count;
  const tags=new Float32Array(n*4);
  for(let i=0;i<n;i++){
    tags[4*i]=kind;tags[4*i+1]=side;tags[4*i+2]=index;tags[4*i+3]=tone;
  }
  return attribute(mesh,'aFeather',tags,4);
}
function skin(nx,ny,fn,reverse=true){
  return shareSeam(grid(nx,ny,fn,reverse),nx,ny);
}

// Body lengthwise profile. The shoulders are full, with a short ivory
// throat and a sudden upward curve from bill to crown.
const body=profile([
 [-.223,.004,.00015,.00016],[-.215,.004,.0071,.011],
 [-.178,.001,.0211,.027],[-.131,-.004,.037,.041],
 [-.092,-.008,.048,.048],[-.051,-.011,.058,.054],
 [-.014,-.011,.063,.057],[.018,-.009,.064,.0571],
 [.062,-.006,.055,.052],[.093,-.001,.044,.043],
 [.113,.001,.037,.037],[.135,.009,.038,.0346],
 [.157,.016,.0394,.0347],[.169,.017,.0396,.0345],
 [.181,.016,.0383,.0326],[.193,.015,.033,.0291],
 [.203,.012,.026,.0234],[.211,.01,.016,.0173],
 [.216,.008,.009,.012],[.222,.006,.0001,.0001]
]);
export function contour(x,theta,out=V()){
  const [h,r,w]=body(x);
  const y=cos(theta);
  const t=cubic(.129,.198,x);
  const cheek=1.+.069*t*cubic(.44,-.31,y);
  return out.set(x,h+r*y,w*sin(theta)*cheek);
}

const culmen=profile([
 [.19,.008,.008,.014,.014],[.203,.007,.013,.0187,.0191],
 [.216,.006,.012,.0126,.0148],[.231,.0057,.0099,.0091,.0111],
 [.263,.0045,.0074,.0053,.0071],[.285,.0029,.0042,.0028,.0038],
 [.302,.0001,.0001,.0001,.0001]
]);
function jaw(upper){
  return skin(51,24,(p,u,v)=>{
    const x=.19+.112*u;
    const [h,r,b,w]=culmen(x);
    const t=cos(v*TAU),z=sin(v*TAU);
    const tip=1.-cubic(.823,1.,u);
    const separate=(upper?.000366:-.000366)*tip;
    const y=upper?(t>0?r*t:0):(t<0?b*t:0);
    p.set(x,h+y+separate,z*w*(upper?1.:.919));
  });
}

// A cross-section of the wing under the contour feathers. Width tapers at
// the wrist. The longest primaries are free of this surface near their tips.
const planform=profile([
 [.011,.048,-.101,.007,.024],[.031,.051,-.114,.011,.0243],
 [.067,.049,-.119,.014,.0241],[.124,.04,-.111,.0157,.0226],
 [.169,.04,-.102,.017,.0213],[.217,.053,-.086,.0175,.0187],
 [.269,.079,-.074,.0171,.0179],[.32,.102,-.058,.0161,.0171],
 [.351,.106,-.05,.0154,.0165],[.391,.095,-.047,.014,.0152],
 [.438,.071,-.052,.012,.0113],[.479,.036,-.064,.009,.0094],
 [.519,.005,-.069,.006,.0072],[.553,-.029,-.083,.004,.0057],
 [.574,-.057,-.091,.002,.0033],[.592,-.093,-.094,.001,.0001]
]);
function airfoil(p,span,a,side,offset=0){
  const [lead,trail,h,t]=planform(span);
  const q=.5-.5*cos(a),camber=.0092*(1.-.792*span)*sin(PI*q);
  return p.set(mix(lead,trail,q),h+camber+sin(a)*(t*(1.-.51*q)+offset),side*span);
}
function featherBase(span,chord,sign){
  const [front,back,h,t]=planform(span);
  const c=clamp(chord);
  return V(mix(front,back,c),h+.0092*(1.-.792*span)*sin(PI*c)+
    sign*(Math.sqrt(Math.max(0.,4.*c*(1.-c)))*t*(1.-.51*c)+.00081),span);
}

export const primaries=[
  // root station, root x, tip station, tip x, width, downward curvature
  [.232,.014,.323,-.127,.054,-.006],
  [.252,.019,.357,-.127,.061,-.007],
  [.273,.026,.404,-.124,.069,-.009],
  [.293,.031,.461,-.126,.073,-.012],
  [.312,.034,.507,-.119,.071,-.015],
  [.333,.041,.551,-.12,.069,-.018],
  [.348,.046,.613,-.127,.064,-.025],
  [.36,.049,.655,-.148,.057,-.029],
  [.377,.052,.693,-.167,.048,-.031],
  [.395,.067,.716,-.184,.046,-.036],
  [.411,.069,.694,-.151,.032,-.033]
];

// Overlapping vanes under load lie on one cambered surface. A section
// normal to the span fixes the trailing edge and the amount of camber.
// Keep the wet end of the longest primary completely free.
const trailing=profile([[.207,-.158,-.009],[.291,-.133,-.005],
  ...primaries.slice(0,10).map(([, ,z,x, ,h])=>[z,x,h])]);
function overlap(p,index,t,r,salt){
  const z=p.z;
  const press=cubic(.104,.438,t)*cubic(.694,.553,z);
  if(press<=0)return;
  const [edge,low]=trailing(z);
  const d=p.x-edge;
  const slope=.336+.043*cubic(.352,.54,z);
  const height=low+d*(slope-1.087*d);
  const rachis=.00058*(1.-r*r)*sqrt(max(0.,1.-t*t))+.00037*sin(PI*t+salt*4.)*t;
  const shift=.00074*(index*10.-(z-.323)*21.9);
  p.y=mix(p.y,height+rachis+shift,.918*press);
}
// Spacing in the outer flight feathers is measured along the shaft.
// A barb continues towards the tip as it runs away from the shaft. Keeping
// that coordinate in the UV lets the lit striae meet the actual split ends.
const progression=s=>s+.897*s*(1.-s);
function vaneEnds(length,salt){
  const dice=prng(salt*0x3fffffff);
  const out=[];
  for(let j=0;j<2;j++){
    const w=new Float32Array(length+1);
    let next=0;
    for(let i=0;i<=length;i++){
      const u=progression(i/length);
      const width=.51+.49*sin(176.*u+salt*73.+j*2.)**2;
      const fade=cubic(.467,.772,u)*cubic(.9996,.986,u);
      const split=i===next;
      if(split)next=i+dice.int(6,29);
      const tuft=split?dice(.054,.184):.024*dice()**3;
      w[i]=(.003+.009*dice()+tuft*width)*fade;
    }
    out.push(w);
  }
  return out;
}
// A split, rounded vane on each side of an asymmetric rachis. The section
// twists towards the tip. Adjacent vanes overlap by varying amounts.
function pennon(start,end,width,kind,side,index,rng,options={}){
  const {bow=.012,curl=.004,twist=.003,length=23,across=8,point=.59,skew=.27,fan=0}=options;
  const d=end.clone().sub(start);
  const norm=1./Math.hypot(d.x,d.z);
  const a=V(d.z*norm,0,-d.x*norm);
  const salt=rng();
  const macro=kind===bird.primary&&index>=.799;
  const ends=macro?vaneEnds(length,salt):null;
  const g=grid(length,across,(p,t,v,i)=>{
    let r=v*2.-1.,u=t;
    if(macro){
      const a=abs(r);
      const h=ends[r>0?1:0][i];
      r*=1.-h*a*a*a;
      const locus=progression(t);
      const turn=cubic(.074,.564,locus);
      u=locus+.067*abs(r)*turn*(1.-locus)/(.135+1.-locus);
    }
    const rachis=clamp(1.-abs(r)*12.);
    let round=Math.pow(Math.max(.000004,1.-Math.pow(u,2.37)),point);
    if(macro)round=Math.pow(1.000094-Math.pow(u,2.37),point)*sqrt((1.00004-u)/(1.00473-u));
    const profile=round*(.48+.52*cubic(.0,.22,u))*(.89+.22*u);
    const lateral=.5*width*r*profile*(1.-skew*r);
    const set=sin(PI*u);
    const x=set*curl*(1.-.48*u);
    const barb=.00027*set*abs(r)*sin(u*25.+salt*31.);
    p.copy(start).addScaledVector(d,u).addScaledVector(a,lateral+x);
    p.y+=bow*set+(twist*r*(.49+u)+.00241*(1-r*r)+.00047*rachis)*round+barb;
    p.x+=fan*set;
    if(kind===bird.primary)overlap(p,index,u,r,salt);
    p.z*=side;
  },side<0);
  if(macro){
    const uv=g.attributes.uv;
    for(let i=0;i<uv.count;i++)uv.setX(i,progression(uv.getX(i)));
  }
  return mark(g,kind,side,index,salt);
}
function wing(side,parts,rng){
  const g=skin(102,40,(p,u,v)=>airfoil(p,mix(.011,.592,u),TAU*v,side),side>0);
  parts.push(mark(g,bird.foil,side));
  // Long, overlapping outer flights.
  for(let i=0;i<primaries.length;i++){
    const [z,x,b,a,w,h]=primaries[i];
    const u=i/(primaries.length-1);
    const start=V(x,.0161-.006*u,z);
    const end=V(a,h,b);
    parts.push(pennon(start,end,w,bird.primary,side,u,rng,
      {bow:.011+.006*u,curl:.012+.021*u,twist:-.0037,length:i===9?612:i>=8?336:48,
        across:i>=8?16:10,point:.362+.125*u,skew:.224,fan:.011*u}));
  }
  for(let i=0;i<15;i++){
    const u=i/14;
    const z=.042+.209*u;
    const start=V(-.016+.031*u,.011,z);
    const end=V(-.174+.041*u-.008*sin(u*PI),-.009+.004*u,.025+.289*u);
    parts.push(pennon(start,end,.039-.003*u,bird.secondary,side,u,rng,
      {bow:.014-.003*u,curl:.006,twist:.003,length:28,point:.465,skew:.19}));
  }
  // Shorter rows on the back and underneath follow the section of the
  // leading edge. These are distinct vanes even at a glancing angle.
  for(const sign of [1,-1])for(let row=0;row<3;row++){
    const n=21+row*5;
    for(let i=0;i<n;i++){
      const u=(i+rng(.17,.76))/n;
      const z=.041+(.386-.0071*row)*u;
      const t=clamp(.049+.094*row);
      const start=featherBase(z,t,sign);
      const spread=(.012+.079*u*u)*(1.-.158*row);
      const span=z+spread;
      const f=.993-.224*row;
      const end=featherBase(span,f,sign);
      end.x-=.022*(1.-.43*row);
      end.y+=sign*(.0008+row*.00048);
      const pull=.0071*(1.-.11*row);
      parts.push(pennon(start,end,.044-.003*row,sign>0?bird.mantle:bird.lining,side,u,rng,
        {bow:sign*pull,curl:.00481+.004*u,twist:sign*.0011,length:14,across:6,point:.521,skew:.12}));
    }
  }
}

function streamers(side,parts,rng){
  for(let i=0;i<7;i++){
    const u=i/6;
    const start=V(-.127,-.002+.007*u,.008+.016*u);
    const end=V(-.245-.183*u**3.47,.013+.045*u*u,.004+.119*u+.016*u**4);
    parts.push(pennon(start,end,.048-.015*u,bird.tail,side,u,rng,
      {bow:.006,curl:.006+.009*u,twist:-.00242,length:34,point:.387+.107*u,skew:.119}));
  }
}

function sphere(center,radii,kind,side=0,detail=24){
  const g=skin(detail,detail,(p,u,v)=>{
    const a=PI*u,b=TAU*v;
    p.set(-cos(a)*radii.x,sin(a)*cos(b)*radii.y,sin(a)*sin(b)*radii.z).add(center);
  });
  return mark(g,kind,side);
}
export const EYE=V(.1776,.0167,.03233);
function features(side,parts,rng){
  const eye=EYE.clone();eye.z*=side;
  parts.push(sphere(eye,V(.00888,.00857,.00492),bird.iris,side,28));
  const ring=skin(72,12,(p,u,v)=>{
    const a=u*TAU,b=v*TAU;
    const lip=.00919+.00121*cos(b);
    p.set(eye.x+lip*cos(a),eye.y+.951*lip*sin(a),
      eye.z+side*(.0015+.00134*sin(b)-.00108*cos(a)));
  },side>0);
  parts.push(mark(ring,bird.socket,side));
  parts.push(sphere(V(.219,.0106,side*.01215),V(.00476,.00164,.00128),bird.nostril,side,13));
  // A fine shadow between the two mandibles.
  const edge=sweep(47,7,u=>{
    const x=.203+.096*u,[y,,b,w]=culmen(x);
    return V(x,y,side*.947*w);
  },t=>.000777*(.44+.56*sin(PI*t)));
  parts.push(mark(edge,bird.lip,side));
  // Feet trail under the rump. Three folded toes, one short inner spur.
  const leg=sweep(18,8,u=>V(-.101-.096*u,-.029+.009*u-.006*sin(PI*u),side*(.023+.009*u)),.00423);
  parts.push(mark(leg,bird.leg,side));
  for(let i=-1;i<=1;i++){
    const toe=sweep(13,7,t=>V(-.188-(.048-.012*abs(i))*t,
      -.02+.01*t-.0031*sin(t*PI),side*(.032+.0089*i*t)),t=>.00279*(1.-.67*t));
    parts.push(mark(toe,bird.hock,side));
  }
  for(let i=0;i<25;i++){
    const a=rng(.091,1.346);
    const start=contour(.151,a);
    const end=contour(rng(.071,.108),a+.039);
    end.y+=rng(.001,.0054);
    parts.push(pennon(start,end,.0097,bird.nape,side,i/24,rng,
      {bow:.0029,curl:.0009,twist:.00083,length:9,across:4,skew:.0}));
  }
}

export function plumage(){
  const parts=[],rng=prng(147923);
  const torso=skin(139,92,(p,u,v)=>contour(-.223+.445*u,TAU*v,p));
  parts.push(mark(torso,bird.body),mark(jaw(true),bird.bill,1),mark(jaw(false),bird.bill,-1));
  for(const side of [-1,1]){
    wing(side,parts,rng);streamers(side,parts,rng);features(side,parts,rng);
  }
  return join(parts);
}
