in vec3 vWorld;
in vec3 vNormal;
in vec2 vWeather;
uniform vec4 uCoast;
uniform vec3 uCoastTint;

vec3 straitHaze(vec3 D,float d,float h,vec3 c){
  float toward=sat(dot(D,uSun));
  float rays=pow(toward,5.68);
  vec2 p=D.xz*d+uEye.xz;
  float turbulence=fractal(p*.0321+vec2(uClock*.0143,-.054));
  float ground=exp(-max(.0,h-1.9*turbulence)*.115);
  float farCloud=mask(350.,1050.,d);
  float altitude=mask(5.,127.,h);
  float scatter=pow(toward,12.8);
  float haze=d*(.641+.51*ground+.263*turbulence-.217*altitude)*uCoast.x;
  vec3 filterColor=exp(-uExtinction*haze);
  vec3 air=.319*uHazeSky+.213*horizonRadiance(D);
  air+=uAureole*(.063+.177*rays+.164*ground)*rays;
  air+=uVeil*(.101+.13*ground);
  vec3 horizon=mix(uHazeSky*.74,uHazeSky*.39+.41*uVeil,altitude);
  vec3 slope=horizon*(.731+.247*turbulence)+uAureole*(.096+.263*scatter)*rays;
  air=mix(air,slope,farCloud);
  float depth=mask(16.,103.,h+17.*(turbulence-.5));
  air*=1.-(.317*depth+.151*mask(.91,.58,toward))*uDawn;
  air+=mix(uVeil,uCloudTop,.68)*depth*farCloud*.197;
  float cool=(1.-ground)*uDawn*mask(.0,158.,d);
  air=mix(air,air*vec3(.63,.73,.98)+uVeil*.148,cool*.69);
  return c*filterColor+air*(1.-filterColor);
}

void main(){
  vec3 p=vWorld;
  float h=p.y-uSurface;
  if(uMirroring>.5&&h<-.042)discard;
  vec3 d=uEye-p;
  float dist=length(d);
  vec3 V=d/max(dist,.001);
  vec3 N=normalize(vNormal);
  float near=mask(254.,27.,dist);
  float aa=max(length(dFdx(p)),length(dFdy(p)));
  vec3 f=normalize(cross(dFdx(p),dFdy(p)));
  if(dot(f,N)<.0)f=-f;
  N=normalize(mix(N,f,.282));
  float lift=mask(-.294,.871,N.y);
  float grit=.515,slate=.5,joints=.5,polish=.14,spray=.0;
  float open=vWeather.x*(.357+.643*vWeather.y);
  if(dist<367.){
    vec3 q=p*vec3(.693,.37,.63);
    q.y+=dot(p.xz,vec2(.238,-.085));
    vec4 fracture=texture(uCloudNoise,q*vec3(.047,.023,.057));
    float y=q.y+fracture.x*.367;
    vec3 cliff=vec3(q.x-.591*y,y,.961*q.z+.074*y);
    float lod=clamp(log2(max(.001,aa*4.58)),.0,4.);
    vec4 small=textureLod(uCloudNoise,cliff*vec3(.393,.187,.312),lod);
    vec4 ribs=textureLod(uCloudNoise,cliff*vec3(.241,.041,.228)+.073*fracture.bgr,lod*.73);
    float seam=fract(y*2.71+fracture.y*.467+small.y*.139);
    float plane=mask(.057,.193,seam)*mask(.973,.764,seam);
    float angle=.367*fracture.z+.35*ribs.b+.278*small.x;
    grit=.146+.64*angle+.381*(small.r-.5);
    slate=mask(.243,.676,.47*fracture.r+.269*ribs.g+.261*small.b);
    joints=mask(.237,.66,.53*ribs.r+.47*fracture.g);
    polish=mask(.391,.748,.71*fracture.w+.29*small.x);
    open*=(.673+.497*grit)*mix(1.,.81+.24*plane,mask(.12,.025,aa));
    vec3 micro=(small.rgb-.5)*vec3(.811,.64,.811)+.313*(ribs.bgr-.5);
    micro.y+=(plane-.5)*.16;
    N=normalize(N+(micro-N*dot(N,micro))*.541*near);
    spray=exp(-max(.0,h)*1.19)*(.224+.96*fracture.g);
  }
  float wet=mask(2.48,.16,h+1.13*(slate-.5)+.53*(grit-.5));
  float rim=sat(1.-dot(N,V));
  float mu=sat(dot(-V,uSun));
  float nl=sat(dot(N,uSun));
  float casting=penumbra(p,N);
  float rough=.673-.261*wet-.121*polish;
  float edge=pow(rim,3.)*pow(mu,3.);
  float drip=wet*(.37+.63*polish);
  vec3 albedo=mix(vec3(.043,.053,.081),vec3(.119,.108,.101),slate);
  albedo=mix(albedo,vec3(.094,.148,.112),.61*lift*joints);
  albedo*=.604+.478*grit+.214*(1.-wet);
  vec3 diffuse=uAmbient*(.281+.613*lift+.113*rim)*uCoast.z;
  diffuse+=uKey*(nl+.051*lift)*casting*.746*uCoast.w;
  vec3 c=albedo*diffuse*clamp(open,.03,1.19);
  float lobe=specGGX(N,V,uSun,max(.192,rough));
  float grazing=(.24+.116*wet)*edge*sqrt(nl);
  vec3 sheen=(.037+.106*drip)*min(2.27,lobe)*uKey+grazing*uCloudKey;
  c+=sheen*open*casting*uCoast.w;
  vec3 salt=mix(vec3(.009,.049,.079),vec3(.139,.127,.149),uDawn);
  c+=salt*drip*(.054+.41*rim)*open;
  c+=mix(vec3(.004,.107,.148),vec3(.144,.086,.049),uDawn)*spray*spray*
     uCoast.y*mask(1.,.01,abs(h))*mask(.17,.78,grit);
  c*=uCoastTint;
  color=vec4(straitHaze(-V,dist,max(.0,h),max(vec3(0.),c)),1.);
}
