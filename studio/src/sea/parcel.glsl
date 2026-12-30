// The same material points feed the opacity field, water shell and spray.
// aStrip contains a texel offset, birth, length and stable parcel ordinal.
uniform highp isampler2D tParcels;
uniform vec4 uKnots;  // fractional index, Hz, metres per marker, metres per unit
uniform vec4 uPlume;  // opacity, size, whitewater, light
uniform vec4 uSpray;  // mist, droplets, optical depth, refractive mix
in vec4 aStrip;
struct Parcel {
  vec3 p;
  vec3 velocity;
  vec3 axis;
  float density;
  float flatness;
  float life;
};
ivec4 parcelKnot(int index){
  return texelFetch(tParcels,ivec2(index&2047,index>>11),0);
}
vec3 minorAxis(int coded){
  vec2 b=vec2((coded>>8)&15,(coded>>12)&15)/7.5-1.;
  vec2 v=.5*vec2(b.x+b.y,b.x-b.y);
  return normalize(vec3(v.x,1.-abs(v.x)-abs(v.y),v.y));
}
bool parcel(float lag,out Parcel item){
  float k=uKnots.x-lag*uKnots.y-aStrip.y;
  if(k<=0.||k>=aStrip.z-1.)return false;
  int i=int(aStrip.x)+int(k);
  float f=fract(k);
  ivec4 b=parcelKnot(i);
  ivec4 c=parcelKnot(i+1);
  vec3 p=vec3(b.xyz);
  vec3 q=vec3(c.xyz);
  vec3 a=k<1.?2.*p-q:vec3(parcelKnot(i-1).xyz);
  vec3 d=k>=aStrip.z-2.?2.*q-p:vec3(parcelKnot(i+2).xyz);
  vec3 h=.5*(q-a);
  vec3 j=a-2.5*p+2.*q-.5*d;
  vec3 o=.5*(d-a)+1.5*(p-q);
  item.p=(p+f*(h+f*(j+f*o)))*uKnots.w;
  item.velocity=(h+f*(2.*j+f*3.*o))*(uKnots.w*uKnots.y);
  item.density=mix(float(b.w&31),float(c.w&31),f)/31.;
  item.life=mask(0.,1.04,k)*mask(aStrip.z-1.,aStrip.z-2.14,k);
  float R=float((b.w>>5)&7)/7.,S=float((c.w>>5)&7)/7.;
  item.flatness=mix(R,S,f);
  vec3 B=minorAxis(b.w),C=minorAxis(c.w);
  if(dot(B,C)<0.)C*=-1.;
  item.axis=normalize(mix(B,C,f*S/max(.00001,item.flatness)));
  return true;
}
vec3 sprayHash(float id){
  // No dependence on active strip ordering or frame number.
  return hash33(vec3(mod(aStrip.w,1771.),floor(aStrip.w/1771.),id*.713+7.02));
}
