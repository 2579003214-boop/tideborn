vec3 seaSurfaceFromBelow(vec3 D,vec3 p) {
  float t=uClock*.116;
  vec2 uv=p.xz;
  vec2 warp=n4(uv*.118+vec2(t*.43,-t*.266)).gb-.5;
  vec2 shear=uv*vec2(.49,.73)+warp*.89+vec2(-t,-t*.7);
  vec2 n=n4(shear).ba-.5;
  n+=.64*(n4(rot2*shear*2.67+vec2(t*1.2,-t)).rg-.5);
  n+=.33*(n4(rot2*shear*5.33+vec2(.83,t*1.1)).rg-.5);
  float ca=texture(uCaustic,p.xz*.068+.137).r;
  vec3 normal=normalize(vec3(.363*n.x,1.,.363*n.y));
  float c=sat(dot(normal,D));
  float window=mask(.645,.681,c);
  vec3 refracted=refract(D,-normal,1.333);
  float m=dot(D,uSun);
  float spec=pow(sat(dot(normalize(D+UP-uSun),normal)),89.);
  float depth=max(0.,uSurface-uEye.y);
  vec3 back=uHorizon*(.53+.33*warp.x+.54*ca);
  vec3 inside=mix(uVeil,uKey,sat(.15+.46*max(refracted.y,0.)+.45*n.x));
  inside+=uKey*min(6.,.026/(1.015-m));
  inside+=uKey*pow(sat(m),72.)*(.9+ca*4.35);
  vec3 sky=mix(back,inside,window)+uKey*spec*.69*mask(.24,.63,D.y);
  vec3 atten=exp(-uExtinction*depth/max(.01,D.y)*1.25);
  return sky*atten+underSky(D)*(1.-atten);
}

vec3 below(vec3 D) {
  vec3 c=underSky(D);
  if(uRift.z>.001){
    float opening=mask(-.311,.15,D.y);
    vec3 gulf=underSky(D)*1.137+uHorizon*(.427+.49*opening);
    c=mix(c,gulf,sat(uRift.z));
  }
  if(D.y>.02)c=mix(c,seaSurfaceFromBelow(D,uEye+D*(uSurface-uEye.y)/D.y),mask(.04,.28,D.y));
  float mu=sat(dot(D,uSun));
  float depth=max(0.,uSurface-uEye.y);
  c+=uVeil*pow(mu,13.)*.081*exp(-depth*.033);
  return c;
}
void main() {
  vec3 d=ray(vUv);
  color=vec4(below(d),1.);
}
