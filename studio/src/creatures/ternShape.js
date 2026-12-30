import {V,TAU,cos,sin,profile,clamp,cubic,gauss,PI} from '../core/motion.js';
import {grid,join,attribute,shareSeam} from '../core/geometry.js';
// Terns fly along +x. The shoulder girdle is at x=0. The body, cap and
// bill use a single closed section so the head silhouette survives a turn.
const body=profile([
  [-.198,-.008,.001,.002],[-.171,-.005,.019,.017],[-.129,.0,.032,.032],
  [-.065,.0,.047,.044],[-.012,-.002,.051,.046],[.025,-.004,.051,.045],
  [.078,-.001,.042,.038],[.109,.004,.036,.032],[.142,.014,.036,.035],
  [.165,.015,.031,.029],[.184,.011,.019,.017],[.191,.007,.0094,.0097],
  [.212,.006,.0073,.0062],[.257,.003,.0029,.0021],[.273,.001,.0002,.0003]
]);
const wing=profile([
  // halfspan distance, chord centre, width, half thickness
  [.0,-.025,.122,.023],[.075,-.037,.132,.021],[.148,-.054,.145,.019],
  [.237,-.031,.151,.016],[.321,.014,.156,.013],[.37,.021,.143,.011],
  [.403,.016,.133,.009],[.47,-.004,.112,.0067],[.535,-.04,.084,.0042],
  [.601,-.095,.051,.0031],[.66,-.155,.017,.0013],[.69,-.19,.001,.0007]
]);
function anatomy(g,section){
  const uv=g.attributes.uv;
  const data=new Float32Array(uv.count*2);
  for(let i=0;i<uv.count;i++){
    data[2*i]=section;
    data[2*i+1]=uv.getX(i);
  }
  return attribute(g,'aTract',data,2);
}
function shell(n,m,fn,rev=false){
  return shareSeam(grid(n,m,fn,rev),n,m);
}
function head(n,m){
  return anatomy(shell(n,m,(p,u,v)=>{
    const x=u*.471-.198;
    const [h,r,w]=body(x);
    p.set(x,h+r*cos(TAU*v),w*sin(TAU*v));
  },true),0);
}
function foil(n,m,side){
  return anatomy(shell(n,m,(p,u,v)=>{
    const span=.013+.677*u;
    const [at,c,b]=wing(span);
    const top=cos(TAU*v);
    const chord=.5+.5*sin(TAU*v);
    const bow=(.016-.0081*u)*Math.sin(PI*chord);
    const end=cubic(.716,1.,chord)*cubic(.07,.28,u);
    const scallop=.5+.5*cos(TAU*(u*20-.127*chord));
    const barb=(.0034+.0039*u)*end*scallop;
    const x=at+c*(.5-chord)-barb;
    const y=.004+bow+b*top*(1.29-.65*chord);
    p.set(x,y,side*span);
  },side>0),side);
}
function tail(n,m,side){
  return anatomy(shell(n,m,(p,u,v)=>{
    const a=.012+.083*u+.021*u*u;
    const w=(.023+.039*Math.sqrt(u))*cubic(1.03,.34,u);
    const z=side*(a+w*cos(TAU*v));
    const y=-.004+.029*u*u+.0022*sin(TAU*v)+Math.abs(z)*.127;
    p.set(-.113-.247*u,y,z);
  },side>0),side*2);
}
function detail(side){
  return anatomy(shell(5,7,(p,u,v)=>{
    const polar=u*PI;
    const r=.0057*Math.sin(polar);
    p.set(.16+.0058*cos(polar),.0174+r*cos(v*TAU),.0298*side+.0037*sin(polar)*sin(v*TAU));
  }),3);
}
export function ternMesh(level=0){
  const high=level>=2,mid=level===1;
  const parts=[head(high?38:mid?17:8,high?18:mid?8:5)];
  for(const side of [-1,1]){
    parts.push(foil(high?69:mid?14:7,high?10:mid?6:4,side));
    parts.push(tail(high?18:mid?8:4,high?6:4,side));
    if(high)parts.push(detail(side));
  }
  return join(parts);
}
