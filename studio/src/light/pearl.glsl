// A small volume inside the glass. Field lines are twisted in world space,
// so the internal parallax survives a roll or reversal of the camera.
vec3 fern(vec3 p, float time){
  p.xy=spin(.81+.53*time)*p.xy;
  p.xz=spin(.21*time+.54)*p.xz;
  float r=length(p);
  float shell=mask(1.,.62,r);
  float k=exp(-sq(3.17*r));
  float spiral=exp(-sq((length(p.xz)+.054*sin(time*1.4+p.y*7.4)-.19-.12*p.y)*19.));
  float seed=length(p.xz+vec2(.024,.056)*sin(9.*p.y+time*1.63));
  float band=.43+.57*mask(-.02,.8,p.z);
  float q=.15*sin(18.*p.x+.49*time)+.059*sin(27.6*p.y+2.*time);
  float edge=p.y*.52-p.x*.27+p.z*.15+q;
  float membrane=g((edge+.056)*23.);
  float twist=8.*p.y-2.56*time;
  p.xz=spin(twist)*p.xz;
  float filaments=g(p.x*36.)*g((p.z-.29+.14*p.y)*49.);
  float wing=membrane*shell*g((r-.445)*6.);
  float flame=exp(-sq(8.1*seed))*g(p.y*2.36);
  vec3 pulse=mix(vec3(.97,.124,.021),GOLD,.4+.6*band);
  vec3 core=vec3(1.5,.89,.4)*(2.1*k+4.81*g(12.3*r));
  return core+pulse*shell*(spiral*(.53+.43*band)+filaments*6.7+wing*1.64+flame*3.03);
}
vec3 pearlLight(vec3 p, vec3 D, vec3 N, float time){
  vec3 I=refract(D,N,1./1.346);
  float len=-2.*dot(N,I);
  vec3 sum=vec3(0.);
  int count=uQuality<.6?7:13;
  for(int i=0;i<13;i++){
    if(i>=count)break;
    float u=(float(i)+.5)/float(count);
    vec3 q=p+I*(len*u);
    sum+=fern(q,time);
  }
  return sum*(len/float(count));
}
