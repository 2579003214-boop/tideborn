// Projected single-scattering lobe around each translucent swimmer.
// Unlike screen bloom the footprint is measured in bell radii.
in vec2 vCone;
in vec4 vHalo;
in vec3 vAura;
void main(){
  float x=length(vCone*vec2(1.,1.118));
  float d=max(.0,x-.727);
  float n=exp(-2.3*x*x)+.468*exp(-.851*d*d);
  float envelope=mask(3.711,2.336,x);
  vec2 fall=vCone+vec2(.0,1.071);
  float arms=exp(-dot(fall*vec2(2.11,.68),fall));
  float amp=clamp(n*.043+arms*.011,.0,.059);
  vec3 c=(vAura*amp+vHalo.rgb*(.131*n+.036*arms))*vHalo.w;
  color=vec4(c*envelope,1.);
}
