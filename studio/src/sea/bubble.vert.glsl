in vec4 aCell;
in vec4 aPhase;
out vec4 vCell;
out vec4 vPhase;
out vec2 vFlow;
void main(){
  vec4 clip=uVP*vec4(aCell.xyz,1.);
  float r=aCell.w;
  float z=clip.w;
  float ri=1./max(.000001,z);
  float px=.5*r*uScreen.y*ri/uLens.x;
  float size=r*(1.43+1.45*r*ri)+2.62*max(.0,z)*uLens.x/uScreen.y;
  vec2 d=uv*2.-1.;
  clip.xy+=d*size/(uLens.x*vec2(uLens.y,1.));
  float near=mask(2.38*r+uLens.z,r*7.4+uLens.z,z);
  float seed=aPhase.x;
  float speed=6.2+11.5*fract(seed*173.7);
  float phase=aPhase.y*speed+seed*166.;
  float stretch=mask(.00074,.0058,r);
  float q=1.-stretch*(.203+.079*sin(1.72*phase)+.112*fract(seed*59.21));
  vCell=aCell;
  vPhase=vec4(fract(seed*11.635),px,near*aPhase.z,q);
  vFlow=vec2(sin(phase),cos(phase*.78+1.1))*stretch*.37;
  if(near<=.001||px<.079)clip=vec4(3.,3.,3.,1.);
  gl_Position=clip;
}
