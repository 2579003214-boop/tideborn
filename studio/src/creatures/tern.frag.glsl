in vec3 vWorld;
in vec3 vNormal;
in vec3 vLocal;
in vec3 vPlume;
in vec3 vRelease;
void main(){
  if(uMirroring>.5&&vWorld.y<uSurface)discard;
  vec3 N=normalize(vNormal);
  vec3 V=uEye-vWorld;
  float d=length(V);
  V/=max(.001,d);
  float kind=vPlume.x;
  float light=sat(dot(N,uSun));
  float feather=.0;
  float cap=.0;
  vec3 white=mix(vec3(.77,.794,.814),vec3(.264,.372,.493),mask(.18,.93,N.y));
  vec3 pigment=white;
  if(kind<.5){
    float bill=mask(.179,.199,vLocal.x);
    cap=mask(.103,.154,vLocal.x)*mask(.009,.021,vLocal.y);
    pigment=mix(pigment,vec3(.012,.023,.045),cap);
    pigment=mix(pigment,vec3(.516,.054,.008),bill);
  }else if(kind<1.5){
    float chord=.5+.5*sin(vPlume.z*TAU);
    float fringe=mask(.742,.93,vPlume.y);
    pigment=mix(pigment,vec3(.047,.081,.131),fringe*(.19+.683*chord));
    float quill=fract(vPlume.y*20.-chord*.13);
    float plane=mask(.4,.84,chord);
    float width=fwidth(vPlume.y)*20.;
    float rib=mask(.18,.013,quill)*plane*mask(.47,.08,width);
    pigment*=1.-.27*plane-.31*rib;
    feather=plane*(.523+.466*fringe)+.089;
  }else if(kind>2.5){
    pigment=vec3(.0021,.0023,.004);
    cap=1.;
  }
  float glancing=pow(sat(-dot(uSun,V)),6.);
  float facing=abs(dot(N,V));
  float translucency=feather*(1.-light)*glancing;
  vec3 reflected=pigment*(uAmbient*(.29+.29*sat(N.y))+uKey*(.44*light+.194*translucency));
  float rim=p5(1.-facing);
  reflected+=uKey*glancing*(.114+.24*feather)*rim*(1.-.63*cap);
  reflected=mix(reflected,vec3(.003,.008,.019),vRelease.z);
  vec3 air=(uHorizon*.286+uVeil*.236);
  vec3 lightPath=exp(-d*uExtinction);
  vec3 radiance=mix(air,reflected,lightPath);
  radiance+=mix(GOLD,IVORY,.331+.46*rim)*vRelease.x*lightPath*(.624+.249*feather+.43*rim);
  color=vec4(max(vec3(0.),radiance),1.);
}
