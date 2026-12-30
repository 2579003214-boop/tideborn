// Seconds relative to the chime. These terms are shared with the emission
// sampler. Evaluate on the unposed coat so a flipper's motion never erases
// or regrows a feather. A second, quieter front returns from the muzzle.
uniform float uMoult;
uniform float uUnspool;
// Work in rest space. The long fibres turn through the shoulder and
// follow the jaw, so successive layers can leave at different times.
vec3 currentLines(vec3 p){
  float bow=.201*sin(1.483*p.x-.813*p.z+.427*p.y)+.078*sin(2.14*p.z+.793*p.x);
  float rise=.162*sin(1.937*p.y+.714*p.x-.526*p.z);
  return vec3(p.x*.51,p.y-bow,p.z-rise);
}
float looseFibres(vec3 stream){
  float trough=n3(stream*vec3(1.376,3.38,3.54));
  float cord=n3(stream*vec3(2.67,16.79,15.27)+trough*1.35);
  float plume=n3(stream*vec3(6.68,46.36,41.79)+cord*1.7);
  return .474*trough+.331*cord+.195*plume;
}
float releaseTime(vec3 p){
  float d=p.x+9.974;
  float body=min(.183+.251*d,3.401-.116*(p.x-3.));
  float fin=mask(1.611,5.39,abs(p.z))*mask(-6.2,-2.7,p.x);
  float shoulder=.478*mask(-.94,1.42,p.x)*mask(4.216,1.89,p.x);
  float orbit=g(length((p-vec3(1.411,.078,1.56))*vec3(2.22,2.251,1.615)));
  float spine=-.104*p.y+.041*sin(3.16*p.y+.654*p.x+2.229*p.z);
  float curl=.041*sin(p.x*1.632+2.247*p.y-2.631*p.z+.92)
    +.029*sin(p.z*4.734+p.y*4.44-3.93*p.x);
  float t=body+shoulder*(.681+.319*mask(-.379,1.18,p.z))+.174*orbit-.802*fin;
  t=min(t,3.695-.029*abs(p.z));
  return max(.038+.031*abs(p.z),t+spine+curl);
}
float splitCoat(vec3 p){
  vec3 stream=vec3(p.x*.72+.093*sin(p.y*4.11+p.z),p.y*1.417,p.z*1.41);
  float back=n3(stream*2.37);
  float fine=n3(stream*6.268+1.733*back);
  float particle=n3(stream*19.14+fine*.936);
  float frost=n3(p*42.6+.164*particle);
  float fracture=.232*(back-.5)+.164*(fine-.5)+.129*(particle-.5)+.082*(frost-.5);
  float span=mask(-6.42,-.72,p.x)*uUnspool;
  if(span>.0){
    vec3 path=currentLines(p);
    float waves=looseFibres(path);
    float whirl=.097*sin(2.914*path.y+2.71*path.z+.762*p.x);
    float pupil=g2((p.xy-vec2(1.411,.078))*vec2(2.47,3.264))*mask(.4,1.3,p.z);
    float braid=whirl+1.056*(waves-.5)-.036;
    float graft=span*(1.-.87*pupil);
    fracture+=graft*clamp(braid,-.381,.323);
  }
  return releaseTime(p)+fracture-uMoult;
}
vec3 seamFire(vec3 c,vec3 p,float gap){
  vec3 warp=p*vec3(3.16,7.43,6.15);
  float stars=n3(warp+23.453)*.462+n3(warp*4.27)*.374+.164*n3(warp*11.);
  float edge=g(gap*20.6);
  float lip=g((gap-.005)*76.);
  float shine=g((gap-.139)*8.6);
  float ribbon=g((releaseTime(p)-uMoult-.346+.081*stars)*76.);
  float flake=mask(.456,.846,stars);
  vec3 hot=mix(vec3(1.,.229,.038),vec3(1.,.723,.343),sat(.42*edge+.58*flake));
  float span=mask(-6.42,-.72,p.x)*uUnspool;
  float scatter=mix(1.,.215+.736*mask(.47,.792,stars),span);
  c=mix(c,hot*(.424+1.191*stars),(.461*edge+.127*shine)*scatter);
  c+=hot*(edge*(1.33+3.74*flake)+lip*4.31+shine*(.078+2.92*flake*flake)+ribbon*(.074+.96*flake))*scatter;
  return c;
}
