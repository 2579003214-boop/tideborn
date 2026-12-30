in vec2 vUv;
in vec3 vHue;
in vec2 vBlur;
void main(){
  float r2=dot(vUv,vUv);
  float z=mix(exp(-4.17*r2),mask(.91,.31,r2)*.54,vBlur.x);
  color=vec4(vHue*z,1.);
}
