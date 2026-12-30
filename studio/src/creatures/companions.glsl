in vec3 vBind;
in vec3 vPos;
in vec3 vNorm;
in vec3 vRestN;
in vec2 vUv;
in vec4 vInfo;
uniform float uFlock;
uniform float uYounger;
void main(){
  vec3 V=normalize(uEye-vPos);
  vec3 N=normalize(vNorm);
  float flank=sat(.466-vRestN.y);
  float rim=p4(1.-sat(dot(V,N)));
  float sky=sat(dot(N,uSun));
  float splash=netLight(vPos);
  float flakes=n3(vBind*1.341+uYounger);
  float pearl=mask(.672,.894,flakes)*flank;
  float stripe=mask(.027,.006,abs(min(vUv.y,1.-vUv.y)-.229))*vUv.x;
  float marking=mask(.342,.784,vUv.x)*flank;
  vec3 hide=vec3(.007,.016,.023)+vec3(.032,.081,.118)*pearl;
  if(vInfo.y<.5){
    hide+=vec3(.016,.074,.087)*(.783*stripe+.71*marking);
  }else hide+=vec3(.014,.063,.074)*flank;
  float sun=(.16+.43*splash)*(.072+.928*sky);
  vec3 light=hide*(uKey*sun+uAmbient*.731);
  float translucency=mask(.54,.94,1.-sat(dot(V,N)));
  light+=vec3(.096,.514,.78)*(rim*.66+translucency*.341)*(.113+sky*sky*.912)*(.569+.544*splash);
  vec3 c=attenuate(light*uFlock,vPos)*.723;
  color=vec4(c,1.);
}
