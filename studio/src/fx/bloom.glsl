uniform sampler2D tSource;
uniform sampler2D tBlur;
uniform vec2 uTexel;
uniform float uFirst;
uniform float uThreshold;
uniform float uUseBlur;

vec3 sampleAt(vec2 p) {
  vec3 c=texture(tSource,p).rgb;
  if(uUseBlur>.5){
    vec4 b=texture(tBlur,p);
    c=mix(c,b.rgb,b.a);
  }
  return max(vec3(0.),c);
}
void main(){
  vec2 o=uTexel;
  vec3 c=sampleAt(vUv)*.28;
  c+=.12*(sampleAt(vUv+o*vec2(1,1))+sampleAt(vUv+o*vec2(-1,1))
      +sampleAt(vUv+o*vec2(1,-1))+sampleAt(vUv-o));
  c+=.06*(sampleAt(vUv+o*vec2(2,0))+sampleAt(vUv+o*vec2(-2,0))
      +sampleAt(vUv+o*vec2(0,2))+sampleAt(vUv+o*vec2(0,-2)));
  if(uFirst>.5){
    float lum=max3(c);
    float k=uThreshold*.67;
    float s=clamp(lum-uThreshold+k,0.,2.*k);
    float contribution=max(.0,max(s*s/(4.*k+.00001),lum-uThreshold));
    c*=contribution/max(lum,.0001);
    c=min(c,vec3(21.));
  }
  color=vec4(c,1.);
}
