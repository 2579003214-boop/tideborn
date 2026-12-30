in vec3 vWorld;
in vec3 vNorm;
in vec2 vUV;
in vec4 vFire;
in vec4 vRhythm;
in vec2 vRelay;
uniform vec4 uColony;

// Each individual has subtly different chromatophore concentrations.
vec3 moonMilk(float index){
  vec3 cyan=mix(vec3(.037,.445,.813),vec3(.068,.829,.974),mask(.0,.41,index));
  vec3 mauve=mix(vec3(.144,.554,1.),vec3(.648,.363,.938),mask(.63,1.,index));
  return mix(cyan,mauve,mask(.409,.629,index));
}
vec3 opal(float index){
  vec3 a=mix(vec3(.137,.789,.946),vec3(.617,.941,1.),mask(.12,.58,index));
  return mix(a,vec3(.956,.675,.833),mask(.65,.97,index));
}
vec3 noctiluca(float index,float field){
  vec3 light=mix(vec3(.137,.991,.866),vec3(.676,.827,1.),index);
  float warm=sat(field*.83);
  return mix(light,mix(GOLD,IVORY,.283),warm);
}
float motif(float dist,float r,float aa){
  float w=sqrt(r*r+aa*aa*.521);
  return min(1.,r/max(w,.000001))*g(dist/max(w,.000001));
}
float flicker(float x,float seed,float time){
  float p=seed*31.24+x*18.465-3.38*time;
  return .52+.48*sin(p+.713*sin(p*2.13));
}
float response(float arrival,float age,float width){
  float onset=age-arrival;
  float wave=g(onset/width);
  float after=mask(-.061,.21,onset)*exp(-max(0.,onset)*1.36);
  return (wave+.277*after)*uColony.y;
}
vec3 incident(vec3 p,vec3 N){
  vec3 delta=uEmber.xyz-p;
  float d2=dot(delta,delta)+.00039;
  float weight=min(5.,uPower/(d2+.84*sq(uEmber.w)));
  float diffuse=sat(dot(delta*inversesqrt(d2),N)*.5+.5);
  return mix(GOLD,IVORY,sat(.519*weight))*weight*(.256+.744*diffuse);
}
vec4 living(vec3 radiance,float alpha,vec3 p){
  vec3 delta=p-uEye;
  float d=length(delta);
  vec3 clear=fogTransmittance(d);
  vec3 haze=underSky(delta/d);
  float density=vRhythm.x;
  float dissolve=mask(.244,2.24,vRhythm.y)*mask(.028,.285,d/max(.01,vRhythm.z));
  vec3 lit=clear*radiance*uColony.x*density+haze*(1.-clear)*alpha;
  return vec4(max(vec3(.0),lit)*dissolve,sat(alpha*dissolve*mix(.641,1.,sat(density))));
}
