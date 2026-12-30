uniform sampler2D uWakes;
uniform vec4 uTrailing;
uniform vec4 uFoil;
in vec4 aVortex;
in vec4 aDrift;
out vec3 vLight;
out vec2 vSprite;
struct Spiral{
  vec3 p;
  vec3 N;
  vec3 B;
  float spin;
  float amplitude;
  float strength;
};
vec4 pointAt(int row,int i){
  return texelFetch(uWakes,ivec2(clamp(i,0,textureSize(uWakes,0).x-1),row),0);
}
Spiral sampleVortex(int line,float age){
  int row=line*3;
  float x=age*uFoil.x;
  int i=int(floor(x));
  float s=fract(x),m=1.-s;
  float A=-.5*s*m*m,D=-.5*s*s*m,C=s*s*(3.-2.*s)-A,B=1.-A-C-D;
  vec4 p=pointAt(row,i-1)*A+pointAt(row,i)*B+pointAt(row,i+1)*C+pointAt(row,i+2)*D;
  vec4 u=mix(pointAt(row+1,i),pointAt(row+1,i+1),s);
  vec4 v=mix(pointAt(row+2,i),pointAt(row+2,i+1),s);
  Spiral vortex;
  vortex.p=p.xyz;
  vortex.spin=p.w;
  vortex.N=normalize(u.xyz);
  vortex.B=normalize(v.xyz);
  vortex.amplitude=v.w;
  vortex.strength=u.w;
  return vortex;
}
vec3 glow(float hot,float s,float hue){
  vec3 warm=mix(vec3(1.,.227,.044),vec3(1.,.781,.325),sat(s));
  vec3 cobalt=mix(vec3(.042,.346,.743),vec3(.324,.768,1.),hue);
  return mix(cobalt,warm,hot);
}
float born(float t,int line){
  float birth=line>=4?49.29:line<2?48.941:48.769;
  return mask(birth,birth+.431,t);
}
