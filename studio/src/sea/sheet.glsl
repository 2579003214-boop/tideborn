uniform vec4 uChalice; // centre, scale
uniform vec4 uImpact; // time, slice, roll, reflected bounce
uniform vec4 uSection; // radial and vertical limits, distance step range
uniform vec4 uLamella; // moving rim, height, axial breakup, ripples
uniform vec4 uRefraction;
uniform vec4 uHush;
uniform sampler2D tCorrugation;

vec4 corrugation(float a){
  float n=float(textureSize(tCorrugation,0).x);
  float x=fract((a-uImpact.z)/TAU)*n;
  int i=int(x),j=i+1;
  if(i>=int(n))i=0;
  if(j>=int(n))j=0;
  return mix(texelFetch(tCorrugation,ivec2(i,0),0),texelFetch(tCorrugation,ivec2(j,0),0),fract(x));
}
vec2 ringWarp(vec2 q,vec4 b){
  float r=q.x/uLamella.x,y=q.y/uLamella.y;
  return vec2(mask(.21,.799,r)*mask(6.11,4.53,q.x),mask(.0,1.,y));
}
vec2 lateral(vec2 p){
  if(uHush.x>.5)return vec2(0.);
  float t=uImpact.x;
  float jet=mask(2.458,3.19,t)*mask(2.77,.766,p.x);
  float tilt=max(.0,p.y-.06);
  return jet*tilt*vec2(.061*sin(.853*p.y-2.*t),.034*cos(.49*p.y-t));
}
vec3 fold(vec2 p,vec2 axis,vec4 b){
  vec2 w=ringWarp(p,b);
  float y=p.y+max(.0,p.y)*w.x*b.y;
  float r=p.x+w.x*(w.y*b.x+b.w);
  vec2 xz=r*axis+lateral(p);
  return vec3(xz.x,y,xz.y);
}
// Inverse map for secondary rays, refined inside the root finder.
vec2 unfold(vec3 p){
  float r=length(p.xz);
  vec2 xy=p.xz-lateral(vec2(r,p.y));
  r=length(xy);
  vec2 q=vec2(r,p.y);
  if(uLamella.z<.001||r<.19*uLamella.x||r>6.11)return q;
  vec4 b=corrugation(atan(xy.y,xy.x));
  float a=ringWarp(q,b).x;
  float y=p.y/(1.+a*b.y*step(.0,p.y));
  float d=mask(.0,uLamella.y,y);
  q=vec2(r-a*(d*b.x+b.w),y);
  a=ringWarp(q,b).x;
  return vec2(r-a*(d*b.x+b.w),p.y/(1.+a*b.y*step(.0,p.y)));
}
