uniform sampler2D tTelephoto;
uniform float uTelephoto;
vec4 fineClouds(vec2 p){
  vec2 px=1./vec2(textureSize(tTelephoto,0));
  // Separable 1:4:6:4:1 reconstruction of both radiance and
  // transmittance, with bilinear pairs evaluated by one texture read.
  vec2 x=vec2(px.x*1.2,0.),y=vec2(0.,px.y*1.2);
  vec4 C=texture(tTelephoto,p);
  vec4 a=texture(tTelephoto,p+x)+texture(tTelephoto,p-x)
    +texture(tTelephoto,p+y)+texture(tTelephoto,p-y);
  vec4 b=texture(tTelephoto,p+x+y)+texture(tTelephoto,p-x-y)
    +texture(tTelephoto,p+x-y)+texture(tTelephoto,p-x+y);
  return (36.*C+30.*a+25.*b)/256.;
}
void main(){
  vec3 D=ray(vUv);
  vec3 d=vec3(D.x,abs(D.y),D.z);
  vec4 weather=uTelephoto>.5?fineClouds(vUv):cloudStack(d,0.);
  vec3 c=skyWithWeather(d,.0,weather);
  vec3 line=uHazeSky+uAureole*(.242+.083*uDawn)*pow(sat(dot(d,uSun)),5.81);
  c=mix(c,line,mask(.021,.0005,D.y));
  color=vec4(max(vec3(0.),c),1.);
}
