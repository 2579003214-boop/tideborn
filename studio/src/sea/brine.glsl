#ifdef QUILL
vec3 vWorld;
vec2 vGrid;
vec2 vTilt;
vec4 vWave;
vec2 vWhite;
vec3 vBrushNormal;
#else
in vec3 vWorld;
in vec2 vGrid;
in vec2 vTilt;
in vec4 vWave;
in vec2 vWhite;
#endif
uniform vec4 uSeam;
uniform vec2 uPurl;
uniform vec2 uQuillShadow;
// At a grazing angle the geometry bias used for whale-scale shadows
// would leave a gap of several centimetres between the feather and its
// shadow. The caster and receiver are disjoint here. Measure the blocker
// distance in metres and integrate a disc with the actual solar aperture.
float wingShade(vec3 world){
  vec3 q=(uLightVP*vec4(world,1.)).xyz*.5+.5;
  vec3 edge=.5-abs(q-.5);
  float trim=mask(.001,.064,min(edge.x,min(edge.y,edge.z)));
  if(trim<.00001)return .0;
  vec2 px=1./vec2(textureSize(uShadow,0));
  vec2 d=vec2(0.);
  vec2 turn=vec2(1.,0.);
  const mat2 phi=mat2(-.73736888,.67549029,-.67549029,-.73736888);
  float depthRange=uQuillShadow.y;
  float spread=uSunSize*uQuillShadow.x;
  for(int j=0;j<8;j++){
    vec2 tap=q.xy+turn*(.00079*float(j)*float(j)*uQuillShadow.x);
    float height=(q.z-textureLod(uShadow,tap,0.).r)*depthRange;
    float weight=mask(-.00042,.00176,height)*mask(1.346,.542,height);
    d+=vec2(max(0.,height),1.)*weight;
    turn=phi*turn;
  }
  if(d.y<.0001)return .0;
  float mean=d.x/d.y;
  float penumbra=max(.991*px.x,mean*spread);
  int taps=uQuality>.823?24:12;
  float shade=.0;
  for(int i=0;i<taps;i++){
    float r=sqrt((float(i)+.5)/float(taps));
    vec2 uv=q.xy+turn*penumbra*r;
    float h=(q.z-textureLod(uShadow,uv,0.).r)*depthRange;
    shade+=mask(-.00052,.0024,h)*mask(1.341,.496,h);
    turn=phi*turn;
  }
  return uCast*trim*mask(.0,.746,d.y)*shade/float(taps);
}
// Short capillary packets peel away from the trace of the vane. Station
// age is evaluated separately on each side, including the rounded ends.
float quillRing(vec2 p){
  float x=clamp(p.x,-4.93,6.52);
  float line=.069*(sqrt(x*x+.76)-.866)*mix(1.391,.843,mask(-1.911,1.274,x));
  float t=uPurl.x-x*.07233;
  vec2 a=vec2(p.x-x,p.y+line);
  float r=sqrt(dot(a,a)+.0016);
  float decay=mask(.0,.071,t)*exp(-.481*t)*mask(3.44,2.69,uPurl.x);
  float power=.628+.372*g((x-.249)*.244);
  float d=r-.651*t;
  float c=r-.431*t;
  float phase=11.912*d+1.24*t+.16*sin(.786*x-.38*t)+.18*sin(2.96*a.y);
  float packet=.00461*g(d/(.212+.117*t))*cos(phase);
  packet+=.01168*g(c/(.417+.154*t))*cos(7.29*c-.533*t-.722);
  packet+=.00161*g((r-1.044*t)/(.39+.037*t))*cos(17.68*r-12.89*t+.41*x);
  return packet*decay*power*mask(.023,.191,r);
}
vec3 purl(vec2 p,vec3 normal){
  if(uSeam.z>-.1)return normal;
  mat2 basis=oceanBasis(uSeam.zw);
  vec2 q=(p-uSeam.xy)*basis*50.;
  if(q.x< -10.||q.x>12.||abs(q.y)>5.)return normal;
  vec2 d=vec2(.025,0.);
  vec2 delta=vec2(quillRing(q+d)-quillRing(q-d),quillRing(q+d.yx)-quillRing(q-d.yx));
  vec2 n=(basis*delta)*(-20.*uPurl.y);
  return normalize(normal+vec3(n.x,0.,n.y)*sat(normal.y));
}
uniform sampler2D tMirror;
uniform sampler2D tMirrorDepth;
uniform vec4 uMirror;
uniform mat4 uReflectedVP;
uniform vec3 uMirrorEye;
uniform sampler2D tShelf;
uniform float uForeshore;
uniform vec4 uShelf;

vec2 surfaceSlope(vec2 p,out float mss,out float curl){
  mat2 mid=oceanBasis(uTwist.xy);
  mat2 tiny=oceanBasis(uTwist.zw);
  vec2 a=spectralUV(p,uPeriod.x);
  vec2 b=spectralUV(mid*p,uPeriod.y);
  vec2 c=spectralUV(tiny*p,uPeriod.z);
  vec2 longWave=texture(tSlope,a).xy;
  vec2 midWave=texture(tSlope,b).zw*mid;
  vec4 finest=texture(tFroth,c);
  vec2 detail=finest.xy*tiny;
  float footprint=max(length(dFdx(b)),length(dFdy(b)));
  float resolution=sat(footprint*6.);
  mss=max(.0,finest.w-dot(detail,detail));
  curl=texture(tSea,b).w+.573*texture(tSwell,a).w+.386*finest.z;
  vec2 slope=longWave+midWave+detail;
  return slope;
}
vec3 seawater(vec2 p,vec3 V,vec3 N,float d,float crests,float roll) {
  float alignment=sat(dot(-V,uSun));
  float scattered=.275+.725*pow(alignment,3.);
  float mu=sat(dot(N,uSun));
  float forward=mask(-.066,.382,roll)*(.094+.91*mu)*pow(alignment,5.);
  float height=mask(-.171,.684,vWave.y-vWave.z*.41);
  float back=mask(.05,.56,crests);
  vec3 c=uBrine*(.702+.117*scattered+.31*height);
  c+=uLip*(.079+.463*scattered)*(height*.42+back*.48+forward);
  c+=uKey*.009*scattered*mu;
  return c;
}
vec3 skyOverWater(vec3 R,vec3 V,vec3 N,float rough,float d){
  vec3 above=normalize(vec3(R.x,max(.011,.74*R.y+.26*abs(R.y)),R.z));
  float blur=clamp(rough,.001,.34);
  float footprint=.5*length(fwidth(above));
  float shininess=max(0.,dot(above,uSun));
  vec4 cloud=cloudStack(above,blur*.227);
  vec3 sun=sunRadiance(above,blur,max(.00014,.661*footprint));
  vec3 base=horizonRadiance(above);
  base+=uAureole*(.053+.024*forwardLobe(shininess,.79)+pow(shininess,3.)*.319);
  base=mix(base,uHazeSky,.37*exp(-above.y*19.8));
  vec3 reflected=base*cloud.a+cloud.rgb;
  float low=mask(-.17,.018,R.y);
  float limit=mask(624.,49.,d);
  float highlight=(.024+.59*uDawn)*specGGX(N,V,uSun,.17+rough*.717);
  float spec=min(2.19,highlight)*mask(.58,.984,shininess);
  reflected+=sun*(.594+.61*limit)*cloud.a*uSea.x;
  reflected+=spec*(.19+.81*cloud.a)*uSolar*uSea.x;
  reflected+=uAureole*(.26+.41*cloud.a)*pow(shininess,47.)*(.81-.68*limit);
  return mix(uBrine+.093*uHazeSky,reflected,low);
}
vec2 reflectionUV(vec3 p){
  vec4 clip=uReflectedVP*vec4(p,1.);
  return .5+.5*clip.xy/max(.00001,clip.w);
}
vec3 reflectedRocks(vec3 base,vec3 R,vec3 V,vec3 N,float rough,float dist){
  vec3 waterPlane=vec3(vWorld.x,uSurface,vWorld.z);
  vec2 planar=reflectionUV(waterPlane);
  float z=linearDepth(textureLod(tMirrorDepth,planar,.0).r);
  float ratio=sat(1.-.833*dist/max(.1,z));
  vec3 straight=vec3(-V.x,V.y,-V.z);
  vec3 warp=mix(straight,R,.642);
  vec3 trace=vWorld+warp*min(631.,dist*ratio/max(.005,1.-ratio));
  vec2 uv=reflectionUV(trace);
  vec2 border=min(uv,1.-uv);
  float coverage=mask(.001,.043,min(border.x,border.y));
  float variance=rough*(.41+1.47*ratio);
  float lod=clamp(log2(max(1.,uMirror.y*variance*.098)),.0,4.1);
  vec4 m=textureLod(tMirror,uv,lod);
  // Only the portion of the reflected ray beyond the free surface is valid.
  float hit=linearDepth(textureLod(tMirrorDepth,uv,0.).r);
  float at=(uReflectedVP*vec4(waterPlane,1.)).w;
  coverage*=mask(at*.943,at*1.013,hit);
  m*=coverage;
  return base*(1.-sat(m.a))+m.rgb;
}
float whiteWater(vec2 p,float crest,float rough,float d){
  float t=uWaterTime;
  vec2 swirl=n4(p*.379+vec2(.03,-.114)*t).ba;
  float stripes=fractal(p*vec2(.781,1.64)+swirl*2.9-vec2(.09,.17)*t);
  float h=crest+.31*stripes+.094*(swirl.x-.5);
  float foam=mask(.493,.80,h+rough*.41);
  float flakes=textureLod(uCloudNoise,vec3(p*.297-swirl*.062,t*.034),clamp(log2(d*.049),.0,4.)).a;
  return foam*(.47+.54*flakes)*mask(212.,44.,d)*uSea.y;
}
float shoreline(vec2 p,float d,float height,float crest,out float backwash){
  vec2 uv=(p-uShelf.xy)*uShelf.zw;
  float dist=texture(tShelf,uv).r*12.;
  backwash=.0;
  if(dist>11.99||min(min(uv.x,uv.y),min(1.-uv.x,1.-uv.y))<.0)return .0;
  vec2 drift=vec2(.087,-.243)*uWaterTime;
  float wash=sin(.982*uWaterTime-.617*dist+1.55*n2(p*.271));
  float clump=fractal(p*.711+drift);
  float foam=fractal(1.379*rot2*p-drift+vec2(.78,.41)*clump);
  float trough=dist+.62*wash+1.298*(clump-.41);
  float surf=mask(3.753,-.74,trough)*(.21+.79*mask(-.19,.25,height+crest+.1*foam));
  float spray=mask(1.573,-.127,dist)*(.33+.86*clump);
  float wave=g((dist-1.2-.67*wash+.53*foam)*2.83);
  backwash=mask(5.96,.17,dist)*(.33+.453*clump+.267*foam)*uForeshore;
  return mask(.311,.979,surf*.51+spray*.413+foam*.596+.223*wave)*uForeshore;
}
vec3 openWater(){
  vec3 E=uEye-vWorld;
  float d=length(E);
  vec3 V=E/max(.0001,d);
  float mss=.0,curl=.0;
  vec2 p=vGrid;
  #ifndef QUILL
  vec2 slope=vTilt;
  if(uWaving>.5){
    slope+=surfaceSlope(p,mss,curl)*vWave.w*(1.-.363*vWhite.y);
  }else{
    vec2 disturbance=n4(p*vec2(6.,9.)+.39*uWaterTime).bg-.5;
    slope+=disturbance*vec2(.062,.089);
  }
  float crest=.64*curl+.36*vWave.x;
  if(vWhite.x>.001){
    vec3 drift=vec3(p.x,vWorld.y,p.y)*.321-vec3(.11,.083,.049)*uWaterTime;
    vec2 foamSlope=textureLod(uCloudNoise,drift,1.48).rg-.5;
    slope+=foamSlope*(vWhite.x*.48);
    mss+=vWhite.x*.041;
    crest+=.97*vWhite.x;
  }
  vec3 N=normalize(vec3(-slope.x,1.,-slope.y));
  if(uCalm.w>.0001){
    vec2 q=(p-uCalm.xy)/uCalm.z;
    float r=length(q);
    slope+=q*(waveProfile(r).y/max(.001,r));
    N=normalize(vec3(-slope.x,1.,-slope.y));
  }
  #else
  float crest=0.;
  vec3 N=vBrushNormal;
  #endif
  N=purl(p,N);
  float nv=dot(N,V);
  if(nv<.022)N=normalize(N+(.026-nv)*V);
  nv=sat(dot(N,V));
  float rough=uSea.z+.48*sqrt(max(.0,mss));
  vec3 R=reflect(-V,N);
  vec3 reflection=skyOverWater(R,V,N,rough,d);
  if(uMirror.z>.5)reflection=reflectedRocks(reflection,R,V,N,rough,d);
  vec3 water=seawater(p,V,N,d,crest,vWave.y-vWave.z);
  float f0=.02037;
  float f=f0+(1.-f0)*p5(1.-sat(nv+.29*rough));
  vec3 c=water*(1.-f)+reflection*f;
  if(uPower>.0001){
    vec3 delta=uEmber.xyz-vWorld;
    float sep=max(.0001,length(delta));
    vec3 L=delta/sep;
    float sphere=atan(uEmber.w/sep);
    float glimmer=sat(dot(L,R));
    float d2=max(0.,2.-2.*glimmer);
    float lobe=g(sqrt(d2)/(.021+rough*.82+.821*sphere));
    float light=specGGX(N,V,L,.13+min(.367,sqrt(sphere))+.21*rough);
    float scale=uPower/(.437+sep*sep);
    float width=max(.00001,.045+sphere);
    float corona=exp(-sqrt(d2)/width);
    float intensity=scale*(.029+.11*sat(dot(N,L))+.64*f*min(42.,light));
    intensity+=uPower*f*(3.32*lobe+.773*corona)*mask(232.,8.,sep);
    c+=amber(intensity);
  }
  float foam=whiteWater(p,crest,rough,d);
  if(vWhite.x>.001){
    vec2 track=p-vec2(.836,.217)*uWaterTime;
    float froth=fractal(rot2*track*3.6+.811*n2(track*.787));
    float spray=mask(.246,.833,vWhite.x+.968*(froth-.396));
    float shards=textureLod(uCloudNoise,vec3(track*.627,uWaterTime*.216),0.).a;
    float veil=mask(.023,.301,vWhite.x)*mask(.139,.693,abs(vWave.y)+.173*shards);
    foam+=spray*(.289+.393*froth)+veil*(.153+.433*shards);
    c+=uLip*(.28+.56*froth)*vWhite.x;
  }
  if(uForeshore>.001){
    float shore;
    foam+=shoreline(p,d,vWave.y,crest,shore);
    c+=uLip*shore*.26;
    c+=mix(vec3(.004,.142,.184),vec3(.049,.027,.013),uDawn)*shore*foam;
  }
  // The mirror already contains the feather. Shadow the light scattered
  // by the water, preserving the reflected sky behind it.
  if(uCast>.00001){
    if(uQuillShadow.x>0.)c-=wingShade(vWorld)*(.374*water*(1.-f)+.034*c);
    else c*=mix(.623,1.,penumbra(vWorld,N));
  }
  float litFoam=1.;
  if(vWhite.x>.012)litFoam=mix(.073,1.,penumbra(vWorld,N));
  vec3 capLight=(.492+.443*sat(2.*vWhite.x))*uAmbient+.365*litFoam*uKey*(.345+.655*sat(dot(N,uSun)));
  c=mix(c,capLight,sat(foam));
  if(uWaterHaze>.001&&d<74.)c*=mix(vec3(.374,.524,.701),vec3(1.),waterShadow(vWorld));
  vec3 view=-V;
  vec3 fog=exp(-d*uExtinction*uSea.w);
  vec3 skyLine=uHazeSky+uAureole*(.242+.083*uDawn)*pow(sat(dot(view,uSun)),5.81);
  c=mix(skyLine,c,fog);
  #ifndef QUILL
  if(uReprise.x>.00001||uCalm.w>.0001)c=afterWater(c,p,N);
  #endif
  return max(vec3(0.),c);
}
