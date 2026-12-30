// The closed drop and the upper cap of the newly joined pool have
// the same two passages through air/water and a reflected return chord.
// Keep radiance, edge width, and chromatic dispersion identical at contact.
vec3 pockets(vec3 p,vec3 I,float t){
  vec3 contribution=vec3(0.);
  for(int i=0;i<23;i++){
    float k=float(i);
    vec3 dice=random4(vec2(31.+3.*k,107.-2.*k)).xyz;
    float phase=dice.x*TAU+.43*t*(.25+dice.z);
    float rho=.321+.579*dice.z;
    float altitude=(dice.y-.5)*1.474+.071*sin(t+4.*k);
    float range=rho*sqrt(max(.01,1.-altitude*altitude));
    vec3 center=vec3(cos(phase)*range,altitude,sin(phase)*range);
    vec3 v=center-p;
    float radius=.00281+.0168*p4(dice.y);
    float u=dot(v,I);
    float r=length(v-I*u)/radius;
    float shape=g((r-.867)*4.16);
    if(r<1.65&&u>.0){
      vec3 n=normalize((I*u-v)/radius-I*sqrt(max(0.,1.-r*r)));
      float light=pow(sat(dot(reflect(I,n),uSun)),16.);
      float cap=mask(.49,-.64,dot(n,vec3(-.34,.77,.12)));
      contribution+=mix(ICE,IVORY,dice.x)*(.128*shape*(.071+cap)+light*2.33*g(r*1.03));
    }
  }
  return contribution;
}

vec3 surfacePolish(vec3 glass,vec3 fire,vec3 reflection,vec3 N,vec3 D,float mu,float f0,float px){
  vec3 glassLight=(glass+fire)*(1.-f0)+reflection*f0;
  float edge=g((mu-.107)*11.1)+.822*g((mu-.264)*24.);
  glassLight+=edge*(.046*ICE+.143*reflection+GOLD*.021*uGlass.x);
  float line=g((mu-.143)*24.);
  float curve=g((mu-.337)*14.)*mask(.167,.851,N.y-.31*N.x);
  float band=mask(-.44,.36,-N.x-N.y*.63)*mask(.716,-.17,N.y+.41*N.x);
  vec3 caustic=mix(ICE,vec3(.367,1.09,1.31),band);
  glassLight+=caustic*(.33*curve+.261*line*(.14+1.1*band))*(.38+.71*mask(.48,.96,abs(N.x)+N.y));
  glassLight+=mix(IVORY,ICE,sat(.43+.58*N.y))*g((mu-.232)*37.)*band*.147;
  glassLight+=reflectionGlints(N,D,clamp(.063/max(.0001,px),.033,1.));
  return glassLight;
}
vec3 getGlass(vec3 I,vec3 N1,vec3 internal,vec3 N2,float h,float lod,
              vec3 tertiary,float exitAngle,float f1){
  float eta=1.3366;
  vec3 transmission=vec3(0.);
  if(exitAngle>.00001)transmission=spectralSky(I,-N1,eta,lod);
  vec3 twice=refract(internal,-N2,eta);
  vec3 secondary=vec3(0.);
  if(dot(twice,twice)>.01){
    secondary=incident(twice,lod+.267)*(.72+.24*sat(dot(twice,N2)));
  }
  secondary+=tertiary;
  vec3 inside=mix(transmission,secondary,f1);
  vec3 absorb=exp(-vec3(.218,.046,.028)*h*uGlass.z);
  return inside*absorb*uGlass.y+vec3(.011,.168,.273)*(1.-absorb);
}
vec3 heartAndEcho(vec3 P,vec3 I,vec3 Q,vec3 internal,float h,float h1,float f1){
  float flicker=1.+.027*sin(uClock*3.217)+.023*sin(uClock*9.17);
  return heartLight(P,I,h,flicker)+heartLight(Q,internal,h1,flicker)*(.496*f1);
}
vec3 innerGleam(vec3 Q,vec3 internal,vec3 I,vec3 N1){
  float filigree=pow(sat(dot(normalize(uHeart.xyz-Q),internal)),327.);
  float sheen=pow(sat(dot(I,N1)),6.);
  return GOLD*(.141*filigree+.022*sheen)*uGlass.x;
}
