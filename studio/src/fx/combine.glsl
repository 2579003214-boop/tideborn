uniform sampler2D tSmall;
uniform sampler2D tLarge;
uniform vec2 uStep;
uniform float uWeight;
void main(){
  vec2 x=vec2(uStep.x*1.18,0.),y=vec2(0.,uStep.y);
  vec3 c=texture(tSmall,vUv).rgb*.25;
  c+=.125*(texture(tSmall,vUv+x).rgb+texture(tSmall,vUv-x).rgb
     +texture(tSmall,vUv+y).rgb+texture(tSmall,vUv-y).rgb);
  c+=.0625*(texture(tSmall,vUv+x+y).rgb+texture(tSmall,vUv+x-y).rgb
     +texture(tSmall,vUv-x+y).rgb+texture(tSmall,vUv-x-y).rgb);
  color=vec4(c*uWeight+texture(tLarge,vUv).rgb,1.);
}
