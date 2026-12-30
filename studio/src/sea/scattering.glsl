// Thin oil-blue atmospheric perspective underwater. Wide volume lighting is
// integrated once in camera space, direct light and attenuation at the surface.
float shadowAt(vec3 p,float bias) {
  if(uCast<=.00001)return 1.;
  vec4 clip=uLightVP*vec4(p,1.);
  vec3 q=clip.xyz*.5+.5;
  vec3 border=.5-abs(.5-q);
  float life=mask(0.,.08,min(border.z,min(border.x,border.y)));
  if(life<.0001)return 1.;
  float depth=texture(uShadow,q.xy).r;
  return 1.-uCast*life*step(depth+bias,q.z);
}
float penumbra(vec3 p,vec3 N){
  if(uCast<=.00001)return 1.;
  vec4 clip=uLightVP*vec4(p+N*.013,1.);
  vec3 q=clip.xyz*.5+.5;
  vec3 border=.5-abs(.5-q);
  float life=mask(0.,.08,min(border.z,min(border.x,border.y)));
  if(life<.0001)return 1.;
  float delta=.00022+.00043*(1.-sat(dot(N,uSun)));
  vec2 texel=1./vec2(textureSize(uShadow,0));
  vec2 pix=q.xy/texel-.5, f=fract(pix);
  vec2 uv=(floor(pix)+.5)*texel;
  vec4 test=step(vec4(q.z-delta),vec4(
    texture(uShadow,uv).r,texture(uShadow,uv+vec2(texel.x,0)).r,
    texture(uShadow,uv+vec2(0,texel.y)).r,texture(uShadow,uv+texel).r
  ));
  return mix(1.,mix(mix(test.x,test.y,f.x),mix(test.z,test.w,f.x),f.y),life*uCast);
}
vec2 seaProject(vec3 p){
  return p.xz+uSun.xz*((uSurface-p.y)/max(.05,uSun.y));
}
// A narrow break overhead. Described on y=0 so the sun can move while
// the clear water above the sanctuary keeps its own position.
vec2 fissureUV(vec3 p){
  return spin(uRift.w)*(p.xz-p.y*uSun.xz/max(.05,uSun.y)-uRift.xy);
}
float crevasse(vec3 p){
  vec2 q=fissureUV(p);
  float channel=q.x+.72*sin(q.y*.846)+.24*sin(q.y*1.989+.13*uClock);
  float mainBeam=g2(vec2(channel*.215,q.y*.116));
  float split=g2(vec2((channel-6.36)*.633,(q.y-1.81)*.196));
  float seams=g2(vec2((channel+5.47)*.578,(q.y+3.16)*.177));
  float shade=.42+.58*n2(q*vec2(.551,.219)+.019*uClock);
  return (.038+mainBeam*2.76+split*1.14+seams*1.64)*shade;
}
float netLight(vec3 p){
  if(uEnvironment.x<.01)return 0.;
  vec2 v=seaProject(p);
  vec2 uv=v*.069+vec2(.133,.16);
  float a=texture(uCaustic,uv).r;
  float b=texture(uCaustic,rot2*(uv*.584)+.249).r;
  float light=min(3.,a*.76+b*.45);
  if(uRift.z>.001)light*=mix(1.,.115+.576*crevasse(p),sat(uRift.z));
  return light;
}
float skyTransmission(float depth) {
  return exp(-max(depth,0.)*uEnvironment.z*.048);
}
vec3 underSky(vec3 direction){
  float up=sat(.47+.69*direction.y);
  float noon=pow(up,2.35);
  float mu=dot(uSun,direction);
  vec3 c=mix(uDepthColor,uHorizon,noon);
  c+=uVeil*(.012*henyey(mu,.74)+.085*pow(sat(mu),3.));
  return c;
}
vec3 fogTransmittance(float d) {
  return exp(-max(0.,d)*uExtinction);
}
vec3 attenuate(vec3 c,vec3 p){
  vec3 to=p-uEye;
  float dist=length(to);
  vec3 D=to/max(.0001,dist);
  vec3 transmission=fogTransmittance(dist);
  vec3 sky=mix(uHorizon,underSky(D),uEnvironment.x);
  return max(vec3(0),c)*transmission+(1.-transmission)*sky;
}
vec3 sunScatter(vec3 p) {
  vec3 b=p-uEmber.xyz;
  float w=dot(b,b)+max(.001,uEmber.w*uEmber.w);
  return GOLD*uPower/w;
}
