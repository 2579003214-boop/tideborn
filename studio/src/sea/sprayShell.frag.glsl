uniform sampler2D tOriginalDepth;
in vec2 vDisc;
flat in vec4 vParcel;
flat in vec4 vLight;
void main(){
  float cap=1.-dot(vDisc,vDisc);
  if(cap<0.)discard;
  float center=vParcel.x+vDisc.x*vParcel.z;
  float halfChord=sqrt(cap)*vParcel.y;
  float front=center-halfChord;
  float ground=linearDepth(texelFetch(tOriginalDepth,ivec2(gl_FragCoord.xy),0).r);
  if(front>=ground)discard;
  #ifdef ACCUMULATE_MASS
    float intercepted=sat(.5+(ground-center)/max(.0001,2.*halfChord));
    float mass=vParcel.w*cap*cap*intercepted;
    color=mass*vec4(1.,vLight.y,vLight.z,vLight.w*.1);
  #else
    gl_FragDepth=deviceDepth(front);
    color=vec4(front-uFocus.x,vLight.x,vLight.y,1.);
  #endif
}
