in vec2 vAcross;
in vec3 vLight;
in vec2 vHue;
void main(){
  float ink=g(vAcross.x*1.968);
  float t=vAcross.y+.084*uTime;
  float lace=n2(vec2(t*3.87,vHue.x+.246*vHue.y));
  float spark=mask(.53,.867,n2(vec2(t*31.32,vHue.x-.171*vHue.y)));
  float power=.146+.88*lace+.723*spark;
  color=vec4(vLight*(ink*power),1.);
}
