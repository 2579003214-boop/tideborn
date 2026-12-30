// Compact depth-aware spline. Integrate the geometry-scattered radiance
// before upsampling it. The reach of the kernel is in small-buffer pixels.
uniform sampler2D tScatter;
uniform vec2 uStep;
vec4 tap(vec2 ofs,float center,float weight){
  vec4 v=texture(tScatter,vUv+uStep*ofs);
  float coverage=weight/(1.+sq((v.a-center)*109.));
  return vec4(v.rgb,1.)*coverage;
}
void main(){
  vec4 a=texture(tScatter,vUv);
  vec4 s=vec4(a.rgb,1.)*1.81;
  s+=tap(vec2( 1., 0.),a.a,1.);
  s+=tap(vec2(-1., 0.),a.a,1.);
  s+=tap(vec2( 0., 1.),a.a,1.);
  s+=tap(vec2( 0.,-1.),a.a,1.);
  s+=tap(vec2( 1., 1.),a.a,.622);
  s+=tap(vec2( 1.,-1.),a.a,.622);
  s+=tap(vec2(-1., 1.),a.a,.622);
  s+=tap(vec2(-1.,-1.),a.a,.622);
  color=vec4(max(vec3(0.),s.xyz/s.w),a.a);
}
