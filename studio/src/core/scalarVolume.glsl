// Some devices limit a 3-D image to 256 texels on each axis. Pair adjacent
// X samples as RG without resampling. Let the hardware interpolate the other
// two dimensions and reconstruct the final interval across channel pairs.
vec3 logicalSize(highp sampler3D source){
  vec3 n=vec3(textureSize(source,0));
#ifdef PAIRED_X
  n.x*=2.;
#endif
  return n;
}
float volumeValue(highp sampler3D source,vec3 uv){
#ifdef PAIRED_X
  float width=float(textureSize(source,0).x);
  float x=clamp(uv.x*(2.*width)-.5,.0,2.*width-1.);
  float cell=floor(.5*x);
  float a=x-2.*cell;
  vec2 pair=textureLod(source,vec3((cell+.5)/width,uv.yz),.0).rg;
  if(a<=1.)return mix(pair.x,pair.y,a);
  float neighbor=textureLod(source,vec3((cell+1.5)/width,uv.yz),.0).r;
  return mix(pair.y,neighbor,a-1.);
#else
  return textureLod(source,uv,.0).r;
#endif
}
