uniform vec4 uLamp;
out vec3 vFocus;
out vec2 vDisk;
out float vPixel;
void main(){
  vec4 clip=uVP*vec4(uEmber.xyz,1.);
  vec2 coord=uv*2.-1.;
  float pixel=2.*max(.0001,clip.w)*uLens.x/uScreen.y;
  float r=max(uEmber.w,1.15*pixel);
  vec2 halfSize=vec2(12.,7.)*r;
  vFocus=uEmber.xyz;
  vDisk=halfSize*coord/max(1.e-6,uEmber.w);
  vPixel=pixel/max(.000001,uEmber.w);
  clip.xy+=halfSize*coord/(vec2(uLens.y,1.)*uLens.x);
  gl_Position=clip;
}
