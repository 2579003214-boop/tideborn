in vec2 vLeaf;
in vec3 vGlow;
in vec2 vBlur;
void main(){
  float d=dot(vLeaf,vLeaf);
  float rim=mask(1.,.713,d);
  float h=mix(exp(-d*4.67),(.293+.134*d)*rim,vBlur.x);
  color=vec4(vGlow*h,1.);
}
