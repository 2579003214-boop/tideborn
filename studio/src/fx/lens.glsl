#ifndef FINITE_SHUTTER
uniform sampler2D tScene;
uniform sampler2D tDepth;
#endif
uniform sampler2D tScatter;
uniform float uHasBeams;
uniform vec2 uSmall;
uniform float uRange;
uniform float uOptics;

// Soft bilateral upsampling across silhouettes. Luminous veils are evaluated
// in the same colour space as the opaque layers before glow and the grade.
vec3 veilAt(vec2 uv,float z){
  vec2 st=uv*uSmall-.5;
  vec2 f=fract(st),base=floor(st)+.5;
  vec2 ofs=1./uSmall;
  vec4 q0=texture(tScatter,base*ofs);
  vec4 q1=texture(tScatter,(base+vec2(1,0))*ofs);
  vec4 q2=texture(tScatter,(base+vec2(0,1))*ofs);
  vec4 q3=texture(tScatter,(base+1.)*ofs);
  vec4 weight=vec4((1.-f.x)*(1.-f.y),f.x*(1.-f.y),(1.-f.x)*f.y,f.x*f.y);
  vec4 de=abs(vec4(q0.w,q1.w,q2.w,q3.w)-min(1.,z/uRange));
  vec4 w=weight/(.0012+de*de*2.);
  vec3 c=(q0.rgb*w.x+q1.rgb*w.y+q2.rgb*w.z+q3.rgb*w.w)/dot(w,vec4(1.));
  return c;
}
void main(){
  float z=linearDepth(texture(tDepth,vUv).r);
  vec3 light=texture(tScene,vUv).rgb;
#ifdef FINITE_SHUTTER
  light=integrateShutter(light,z,vUv);
#endif
  if(uHasBeams>.5)light+=veilAt(vUv,z);
  color=vec4(max(light,vec3(0.)),sat(.5+.5*coc(z)/uFocus.z));
}
