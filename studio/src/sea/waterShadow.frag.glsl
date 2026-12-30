in vec2 vDisc;
flat in vec2 vEnergy;
void main(){
  float a=1.-dot(vDisc,vDisc);
  if(a<=0.)discard;
  float t=a*a*vEnergy.x;
  color=vec4(t,t*vEnergy.y,t*vEnergy.y*vEnergy.y,0.);
}
