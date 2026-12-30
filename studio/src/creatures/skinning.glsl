uniform highp sampler2D uSkeleton;
mat4 joint(int index) {
  return mat4(
    texelFetch(uSkeleton,ivec2(0,index),0),
    texelFetch(uSkeleton,ivec2(1,index),0),
    texelFetch(uSkeleton,ivec2(2,index),0),
    texelFetch(uSkeleton,ivec2(3,index),0));
}
mat4 skin(float index) {
  int i=int(index);
  float f=fract(index);
  return joint(i)*(1.0-f)+joint(i+1)*f;
}
// 81 vertebral stations followed by two rows of 25 pectoral joints.
// Interpolate against thorax skin over the fleshy root of each flipper.
mat4 living(float index,vec3 bindPos) {
  mat4 m=skin(index);
  if(index>=81. && index<115.){
    float station=mod(index-81.,25.)/24.;
    if(station<.348){
      float rib=clamp((6.08-bindPos.x)*5.,0.,80.);
      float w=smoothstep(.019,.348,station);
      m=skin(rib)*(1.-w)+m*w;
    }
  }else if(index>=131.&&index<148.){
    float station=mod(index-131.,13.)/12.;
    if(station<.294){
      float vertebra=clamp((6.08-bindPos.x)*5.,0.,80.);
      float w=smoothstep(.021,.294,station);
      m=skin(vertebra)*(1.-w)+m*w;
    }
  }
  return m;
}
