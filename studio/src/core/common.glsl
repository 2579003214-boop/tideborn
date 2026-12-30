// Shared linear-light conventions. World +Y is up. Looking down -Z at zero roll.
precision highp float;
precision highp int;
precision highp sampler2D;
precision highp sampler3D;

uniform vec2 uScreen;
uniform mat3 uBasis;
uniform mat4 uVP;
uniform vec3 uEye;
uniform vec4 uLens;
uniform vec4 uFocus;
uniform float uTime;
uniform float uClock;
uniform float uQuality;
uniform vec4 uEnvironment;
uniform vec3 uSun;
uniform vec3 uKey;
uniform vec3 uAmbient;
uniform vec3 uDepthColor;
uniform vec3 uHorizon;
uniform vec3 uVeil;
uniform vec3 uExtinction;
uniform vec4 uEmber;
uniform float uPower;
uniform float uDawn;
uniform float uPulse;
uniform highp sampler2D uRand;
uniform highp sampler2D uBlue;
uniform highp sampler3D uCloudNoise;
uniform highp sampler2D uCaustic;
uniform highp sampler2D uShadow;
uniform mat4 uLightVP;
uniform float uCast;
uniform float uSunSize;
uniform float uSurface;
uniform float uMirroring;
uniform vec3 uFocalPoint;
uniform vec2 uBend;
uniform vec4 uRift;

const float PI=3.141592653589793, TAU=6.283185307179586;
const vec3 UP=vec3(0.,1.,0.);
const vec3 GOLD=vec3(1.,.393,.087);
const vec3 ICE=vec3(.185,.718,1.);
const vec3 IVORY=vec3(1.,.829,.549);
const vec3 COPPER=vec3(.687,.189,.064);
const vec3 LUMA=vec3(.2126,.7152,.0722);

float sum3(vec3 v){return v.x+v.y+v.z;}
float sq(float f){return f*f;}
float tri(float f){return 1.-abs(f*2.-1.);}
float sat(float f){return clamp(f,0.,1.);}
vec2 sat(vec2 f){return clamp(f,0.,1.);}
vec3 sat(vec3 f){return clamp(f,0.,1.);}
float p5(float x){float a=x*x;return a*a*x;}
float p4(float x){x*=x;return x*x;}
float max3(vec3 v){return max(v.x,max(v.y,v.z));}
float luminance(vec3 c){return dot(LUMA,c);}
float getT(float a,float b,float x){return sat((x-a)/(b-a));}
float mask(float a,float b,float x){float y=getT(a,b,x);return y*y*(3.-2.*y);}
float band(float a,float b,float c,float d,float x){return mask(a,b,x)*mask(d,c,x);}
float g(float x){return exp(-x*x);}
float g2(vec2 x){return exp(-dot(x,x));}
uniform sampler2D tWaterShadow;
uniform float uWaterHaze;
// Approximate a line integral toward the sun from three density moments
// rather than using the closest droplet as a fully opaque shadow caster.
float waterShadow(vec3 p){
  if(uWaterHaze<.001)return 1.;
  vec3 s=(uLightVP*vec4(p,1.)).xyz*.5+.5;
  vec2 r=.5-abs(.5-s.xy);
  float edge=mask(0.,.045,min(r.x,r.y));
  if(edge<=.0)return 1.;
  vec3 field=textureLod(tWaterShadow,s.xy,0.).rgb;
  if(field.r<.001)return 1.;
  float mean=field.g/field.r;
  float w=max(.078,field.b/field.r-mean*mean);
  float z=dot(p-uFocalPoint,uSun)+.066;
  float deviation=z-mean;
  float ahead=.5-.5*deviation*inversesqrt(w*.614+deviation*deviation);
  return exp(-uWaterHaze*edge*field.r*ahead);
}
float cubic1(float x){x=sat(x);return x*x*(3.-2.*x);}
mat2 spin(float a){float s=sin(a),c=cos(a);return mat2(c,s,-s,c);}
vec3 ray(vec2 uv){
  vec2 xy=(2.*uv-1.)*uLens.x*vec2(uLens.y,1.)+uBend;
  return normalize(uBasis*vec3(xy,-1.));
}
vec3 rayAt(vec2 uv, float z){
  vec2 xy=(2.*uv-1.)*uLens.x*vec2(uLens.y,1.)+uBend;
  return uEye+uBasis*vec3(xy,-1.)*z;
}
float linearDepth(float d) {
  return uLens.z*uLens.w/(uLens.w-d*(uLens.w-uLens.z));
}
float deviceDepth(float z) {
  return (uLens.w-uLens.z*uLens.w/max(z,uLens.z))/(uLens.w-uLens.z);
}
float viewZ(vec3 p){return -dot(uBasis[2],p-uEye);}
vec3 frameUV(vec3 p){
  vec4 q=uVP*vec4(p,1.);
  return vec3(.5+.5*q.xy/q.w,q.w);
}
float coc(float z){
  return clamp((1.-uFocus.x/max(z,.0001))*uFocus.y,-uFocus.z,uFocus.z);
}
float hash11(float p) {
  p=fract(p*.1031);
  p*=p+33.33;
  p*=p+p;
  return fract(p);
}
float hash12(vec2 p){
  vec3 n=fract(p.xyx*vec3(.1031,.1030,.0973));
  n+=dot(n,n.yzx+33.33);
  return fract((n.x+n.y)*n.z);
}
vec2 hash22(vec2 p){
  vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));
  q+=dot(q,q.yzx+33.33);
  return fract((q.xx+q.yz)*q.zy);
}
float hash13(vec3 p){
  vec3 q=fract(p*.1031);
  q+=dot(q,q.zyx+31.32);
  return fract((q.x+q.y)*q.z);
}
vec3 hash33(vec3 p){
  vec3 q=fract(p*vec3(.1031,.1030,.0973));
  q+=dot(q,q.yxz+33.33);
  return fract((q.xxy+q.yxx)*q.zyx);
}
float interleaved(vec2 px){
  return fract(52.9829189*fract(dot(px,vec2(.06711056,.00583715))));
}
float blue(vec2 px){
  return (texelFetch(uBlue,ivec2(floor(px))&127,0).r*255.+.5)/256.;
}
vec4 random4(vec2 p){return textureLod(uRand,(floor(p)+.5)/256.,0.);}
vec4 n4(vec2 p){
  vec2 f=fract(p);f=f*f*(3.-2.*f);
  return textureLod(uRand,(floor(p)+f+.5)/256.,0.);
}
float n2(vec2 p){return n4(p).x;}
float n3(vec3 p){
  vec3 f=fract(p);f=f*f*(3.-2.*f);
  vec3 i=floor(p);
  vec2 uv=i.xy+vec2(37.,103.)*i.z+f.xy;
  vec2 b=textureLod(uRand,(uv+.5)/256.,0.).rg;
  return mix(b.x,b.y,f.z);
}
const mat2 rot2=mat2(.8,.6,-.6,.8);
const mat3 rot3=mat3(.0,.8,.6, -.8,.36,-.48, -.6,-.48,.64);
float fractal(vec2 p){
  float f=.534*n2(p);
  p=rot2*p*2.05+9.6;f+=.267*n2(p);
  p=rot2*p*2.03+14.;f+=.133*n2(p);
  p=rot2*p*2.07+1.9;f+=.066*n2(p);
  return f;
}
float fractal3(vec3 p){
  float f=.533*n3(p);
  p=rot3*p*2.04+13.;f+=.267*n3(p);
  p=rot3*p*2.02+28.;f+=.133*n3(p);
  p=rot3*p*2.07+5.;f+=.067*n3(p);
  return f;
}
vec3 jitter3(vec3 p){return vec3(n3(p),n3(p+23.47),n3(p-4.12))-.5;}

float henyey(float mu,float anisotropy){
  float a=anisotropy*anisotropy;
  float d=max(.0001,1.+a-2.*anisotropy*mu);
  return (1.-a)/(d*sqrt(d));
}
vec3 fresnelSchlick(vec3 F0,float cosTheta){
  return F0+(1.-F0)*p5(1.-sat(cosTheta));
}
float specGGX(vec3 N,vec3 V,vec3 L,float roughness) {
  vec3 H=normalize(V+L);
  float nL=sat(dot(N,L)),nV=sat(dot(N,V)),nH=sat(dot(N,H));
  float a=roughness*roughness,a2=a*a;
  float d=nH*nH*(a2-1.)+1.;
  float D=a2/(PI*d*d+1.e-9);
  float l=nV*sqrt(nL*nL*(1.-a2)+a2);
  float v=nL*sqrt(nV*nV*(1.-a2)+a2);
  return (.5*D*nL)/max(1.e-4,l+v);
}
vec3 amber(float intensity){return mix(GOLD,IVORY,smoothstep(.1,3.,intensity))*intensity;}
