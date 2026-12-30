uniform sampler2D tFront;
uniform float uReach;
in vec4 vAtClose;
void main(){
  // Compare to the finished opaque surface, including stationary objects
  // and water that may occlude these triangles. Allow two 24-bit units.
  float z=texelFetch(tFront,ivec2(gl_FragCoord.xy),0).r;
  if(abs(z-gl_FragCoord.z)>1.32e-7||vAtClose.w<=.00001)discard;
  vec2 end=(.5+.5*vAtClose.xy/vAtClose.w)*uScreen;
  vec2 halfTravel=(end-gl_FragCoord.xy)*.5;
  float r=length(halfTravel);
  // Soft shoulder for a wing tip passing very close to the glass.
  float k=r/uReach;
  halfTravel*=inversesqrt(sqrt(1.+k*k*k*k));
  color=vec4(halfTravel,length(halfTravel),linearDepth(z));
}
