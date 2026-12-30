in vec4 vPath;
in vec3 vEmission;
void main(){
  float s=vPath.y*1.23;
  float phase=vPath.w;
  vec3 broke=n4(vec2(s*7.53,phase)).rgb;
  float lace=fractal(vec2(s*4.79,phase));
  float energy=mask(.224,.716,lace*.736+broke.y*.264);
  float fine=g(vPath.x*2.126);
  float bead=mask(.72,.944,broke.x)*g(vPath.x*1.77);
  float burst=mask(.853,.959,broke.z)*g(vPath.x*1.614);
  float ember=.78+.22*sin(2.31*s+phase+2.184*uClock);
  color=vec4(vEmission*((.014+.296*energy)*fine+.731*bead+.87*burst)*ember,0.);
}
