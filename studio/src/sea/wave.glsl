uniform sampler2D tSwell;
uniform sampler2D tSea;
uniform sampler2D tSlope;
uniform sampler2D tFroth;
uniform vec3 uPeriod;
uniform vec4 uTwist;
uniform float uWaterTime;
uniform float uWaving;
uniform vec4 uSurge;
uniform vec4 uSea;
uniform vec4 uPool;
uniform vec3 uBrine;
uniform vec3 uLip;
uniform vec4 uRipples;
uniform vec4 uRing;
uniform vec4 uCalm;
uniform vec4 uLapse;
uniform vec4 uReprise;
uniform sampler2D tRefrain;
vec2 waveProfile(float r){
  float x=r*uLapse.x+uLapse.y;
  vec2 w=textureLod(tRefrain,vec2(x,uLapse.z),.0).rg;
  return uCalm.w*w*mask(.999,.91,x);
}

mat2 oceanBasis(vec2 c){return mat2(c.x,c.y,-c.y,c.x);}
vec2 spectralUV(vec2 p,float period){
  return p/period+(.5/128.);
}
void breaker(vec2 p,vec2 aim,float length,float height,float initial,inout vec3 d,inout vec2 slope){
  float k=TAU/length;
  float phase=dot(p,aim)*k-sqrt(9.81*k)*uWaterTime+initial;
  float x=sin(phase),y=cos(phase);
  float h=height*(y+.31*height*k*(y*y-x*x));
  slope-=aim*(height*k*x*(1.+1.24*height*k*y));
  d+=vec3(aim.x*-.65*x*height,h,aim.y*-.65*x*height);
}
void groundSwell(vec2 p,out vec3 d,out vec2 slope){
  d=vec3(0.);
  slope=vec2(0.);
  float s=uSurge.x;
  breaker(p,vec2(-.249,.9685),42.63,s*.68,.665,d,slope);
  breaker(p,vec2(.185,.9827),29.43,s*.421,4.71,d,slope);
  breaker(p,vec2(-.669,.7433),69.62,s*.394,2.693,d,slope);
  breaker(p,vec2(-.478,.8783),14.93,s*.18,2.121,d,slope);
  if(uWaving<.5){
    breaker(p,vec2(-.742,.6704),8.97,s*.294,.119,d,slope);
    breaker(p,vec2(.376,.9266),5.62,s*.21,1.617,d,slope);
    breaker(p,vec2(-.997,.0774),3.080,s*.148,.413,d,slope);
    breaker(p,vec2(.042,.9991),2.053,s*.159,2.614,d,slope);
    breaker(p,vec2(-.145,.9894),1.662,s*.073,4.823,d,slope);
    breaker(p,vec2(.02,.9998),.742,s*.066,1.730,d,slope);
    breaker(p,vec2(.682,-.731),.492,s*.037,3.29,d,slope);
    breaker(p,vec2(.749,.663),.217,s*.013,2.44,d,slope);
  }
}
float rippleSurface(vec2 q,out vec2 slope) {
  slope=vec2(0.);
  if(uRing.w<.00001 || uRing.z<0.)return 0.;
  float age=uRing.z;
  float radius=length(q-uRing.xy);
  vec2 D=(q-uRing.xy)/max(.00001,radius);
  float amplitude=uRing.w*mask(0.,.07,age)*exp(-.79*age)*mask(3.6,1.7,radius);
  float phase=radius-1.04*age;
  float width=.118+.17*age;
  float k=23.2;
  float envelope=g(phase/width);
  float p=phase*k-.24*age*age;
  float h=amplitude*(envelope*cos(p)-.44*g((phase+.36)*5.)*cos(1.23*p-.6));
  slope=D*amplitude*(envelope*(-k*sin(p)-2.*phase*cos(p)/sq(width))+
    .44*g((phase+.36)*5.)*(1.23*k*sin(1.23*p-.6)+50.*(phase+.36)*cos(1.23*p-.6)));
  return h;
}
