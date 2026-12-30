uniform vec4 uCloud;
uniform vec4 uWind;
uniform vec4 uLuminous;
uniform vec4 uDiamond;
uniform vec4 uEclipse;
uniform vec4 uCirrus;
uniform vec4 uCloudScale;
uniform vec3 uSolar;
uniform vec3 uCloudKey;
uniform vec3 uCloudBase;
uniform vec3 uCloudTop;
uniform vec3 uAureole;
uniform vec3 uHazeSky;
uniform vec2 uBearing;
uniform vec4 uWeatherGrid;
uniform highp sampler3D uWaterContent;

// A nonlinear panoramic coordinate gives the horizon more samples. It
// wraps around the camera, including the reverse angles reflected in waves.
const float centerDensity=5.91;
const float aMax=3.61524732;
const float pitchPower=2.78;
const float basePitch=-.076;
vec3 skyRay(vec2 uv){
  float a=sinh((uv.x*2.-1.)*aMax)/centerDensity;
  float h=basePitch+(PI*.5-basePitch)*sinh(uv.y*pitchPower)/sinh(pitchPower);
  vec2 d=cos(a)*uBearing+sin(a)*vec2(-uBearing.y,uBearing.x);
  return vec3(d.x*cos(h),sin(h),d.y*cos(h));
}
vec2 skyUV(vec3 d){
  float angle=atan(dot(d.xz,vec2(-uBearing.y,uBearing.x)),dot(d.xz,uBearing));
  float x=asinh(angle*centerDensity)/aMax;
  float altitude=asin(clamp(d.y,-1.,1.));
  return vec2(x*.5+.5,asinh(sat((altitude-basePitch)/(PI*.5-basePitch))*sinh(pitchPower))/pitchPower);
}
vec3 horizonRadiance(vec3 d){
  float h=max(0.,d.y);
  vec3 base=mix(uHorizon,uVeil,1.-exp(-h*6.42));
  return mix(base,uDepthColor,1.-exp(-h*h*6.18-h*1.82));
}
float forwardLobe(float a,float k){
  float t=1.+k*k-2.*k*a;
  return (1.-k*k)/max(.00001,t*sqrt(t));
}
float curvature(vec3 pos){
  return dot(pos.xz,pos.xz)*uCloudScale.z;
}
float intercept(float y,float origin,float slope){
  float a=uCloudScale.z*(1.-slope*slope);
  float h=max(.000001,y-origin);
  return 2.*h/max(.00002,sqrt(max(.0,slope*slope+4.*a*h))+slope);
}
vec3 polar(vec3 d){
  vec3 right=normalize(vec3(-uSun.z,0.,uSun.x));
  return vec3(dot(d,right),dot(d,cross(right,uSun)),dot(d,uSun));
}
float unobscured(vec3 d){
  float k=sat((d.y+.011)*160.);
  return k*k*(3.-2.*k);
}
