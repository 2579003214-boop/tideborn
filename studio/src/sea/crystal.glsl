precision highp samplerCube;
uniform samplerCube tGlobe;
uniform float uGlobeSize;
uniform vec4 uGem;
uniform vec4 uGlass;
uniform vec4 uHeart;

vec3 incident(vec3 D,float blur){
  return textureLod(tGlobe,D,max(.0,blur)).rgb;
}
float waterFresnel(float cosine){
  float mu=sat(cosine);
  float c=sqrt(max(.000001,1.-.55972*(1.-mu*mu)));
  float s=(mu-1.3366*c)/(mu+1.3366*c);
  float p=(c-1.3366*mu)/(c+1.3366*mu);
  return clamp(.5*(s*s+p*p),.0,1.);
}
// The focus in the orb is integrated along a refracted chord. The scene in
// the centre is therefore displaced by parallax as the camera sweeps past.
vec3 heartLight(vec3 start,vec3 I,float length,float flicker){
  vec3 offset=uHeart.xyz-start;
  float near=dot(offset,I);
  float r=max(.0001,uHeart.w);
  vec3 lateral=(I*near-offset)/r;
  float b=dot(lateral,lateral);
  float rho=sqrt(b);
  float gate=mask(-r*.67,r*.23,near)*mask(-r*.67,.12*r,length-near);
  if(gate<.001)return vec3(0.);
  vec3 halo=GOLD*(.087/(.143+b)+.192*exp(-1.81*rho));
  vec3 c=vec3(0.);
  if(b<1.24){
    float h=sqrt(max(0.,1.22-b));
    int count=uQuality<.55?10:uQuality<1.08?18:26;
    for(int j=0;j<count;j++){
      float q=h*((float(j)+.5)*2./float(count)-1.);
      vec3 p=lateral+q*I;
      c+=fern(p,uClock);
    }
    c*=2.*h/float(count);
  }
  float spar=g((rho-.726)*47.)*mask(.46,-.74,lateral.y+.2*lateral.x);
  c+=.156*spar*IVORY;
  return (c+.76*halo)*uGlass.x*gate*flicker;
}
vec3 spectralSky(vec3 I,vec3 N,float eta,float lod){
  vec3 r=refract(I,N,eta+.00499*uGlass.w);
  vec3 g=refract(I,N,eta);
  vec3 b=refract(I,N,eta-.00383*uGlass.w);
  vec3 a=incident(g,lod);
  if(uGlass.w<.001||uQuality<.52)return a;
  return vec3(incident(b,lod+.17).r,a.g,incident(r,lod+.07).b);
}
vec3 silica(vec3 R,float blur,float cosine){
  vec3 map=incident(R,blur);
  float mu=dot(R,uSun);
  float rim=exp(-abs(mu-cos(uSunSize))*628.);
  vec3 far=mix(uHorizon,uVeil,mask(.0,.24,R.y));
  map+=far*(.083+.084*p5(1.-cosine))+.107*uKey*rim;
  return map*uGlass.y;
}
float glint(vec3 N,vec3 D,vec3 target,float spread){
  vec3 H=normalize(target-D);
  float polar=sat(dot(N,H));
  return exp((polar-1.)*spread);
}
vec3 reflectionGlints(vec3 N,vec3 D,float size){
  vec3 light=normalize(vec3(-.434,.741,.439));
  vec3 soft=normalize(vec3(.74,.44,-.28));
  float line=glint(N,D,light,5048.*size);
  float spot=glint(N,D,light,604.*size);
  float opposite=glint(N,D,soft,2111.*size);
  return (5.27*line+.57*spot)*vec3(.811,.959,1.)+
      (.63*opposite+2.04*glint(N,D,uSun,2933.*size))*IVORY;
}
