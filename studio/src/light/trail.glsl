uniform sampler2D uSpine;
uniform vec4 uWakeColor;
uniform vec4 uBrush;
uniform vec4 uLoose;
in vec4 root;
in vec4 spice;
out float vAge;
out vec2 vUv;
out vec3 vDelight;
const float lengthMinusOne=111.;
vec4 history(int j,float s){
  float q=clamp(s,.0,1.)*lengthMinusOne;
  int k=min(110,int(q));
  vec4 a=texelFetch(uSpine,ivec2(k,j),0);
  vec4 b=texelFetch(uSpine,ivec2(k+1,j),0);
  return mix(a,b,fract(q)+step(lengthMinusOne,q));
}
vec3 cord(float age,vec4 root0,float loose){
  float t=uClock;
  vec4 event=history(0,age);
  vec3 N=history(1,age).xyz;
  vec3 B=history(2,age).xyz;
  float wrap=root0.x*TAU+.86*sin(root0.y*29.+age*4.13+t*.66);
  float angle=wrap+(age*(1.17+root0.y)*6.27-t*1.39)*mix(-1.,1.,step(.384,root0.z));
  float width=.49+1.39*root0.z+.84*sin(angle*2.1-5.71*age);
  width*=.28+smoothstep(0.,.78,age)*2.52;
  float flow=sin(56.*root0.y+age*7.9+uClock*.966);
  vec3 offset=cos(angle)*N+sin(angle)*B;
  vec3 knot=flow*B+sin(47.6*root0.x+10.9*age-1.27*t)*N;
  vec3 p=event.xyz+(offset*width+knot*(age*2.17))*(uBrush.z*event.w);
  p.y+=uLoose.x*age*age*event.w;
  p+=loose*vec3(spice.xyz-.5)*event.w*(1.24+9.31*age)*uBrush.z;
  return p;
}
float feather(float a) {
  return mask(-.001,.024,a)*mask(1.,.031,a);
}
vec3 tint(float h) {
  return mix(vec3(1.,.318,.046),vec3(1.,.889,.62),h*h)*uWakeColor.rgb;
}
