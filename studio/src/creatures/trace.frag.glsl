in vec4 vPath;
in vec4 vParam;
in vec3 vHue;
void main(){
  float s=vPath.y*1.23;
  float phase=vPath.w;
  vec3 broken=textureLod(uRand,(vec2(s*7.53,phase)+.5)/256.,0.).rgb;
  float lace=fractal(vec2(s*4.79,phase));
  float ink=mask(.284,.62,lace*.736+broken.y*.264);
  float light=.29+.71*mask(.119,.87,n2(vec2(s*2.247-.953*uClock,phase)));
  float fire=.16+1.48*g((vParam.w-.014)*17.);
  float shape=mask(.99,.036,abs(vPath.x));
  float striation=.379+.28*broken.r+.341*sin(2.33*vPath.y+phase);
  float energy=(.22+.78*ink)*(.3+.89*light)+striation*.095;
  color=vec4(vHue*shape*energy,1.);
}
