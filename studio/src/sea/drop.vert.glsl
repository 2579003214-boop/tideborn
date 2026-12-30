in vec4 aDew;
in vec4 aState;
in vec4 aStrain;
uniform vec4 uPole;
uniform vec4 uSuture;
out vec4 vDew;
out vec4 vState;
out vec4 vStrain;
void main(){
  vec4 clip=uVP*vec4(aDew.xyz,1.);
  vec2 offset=2.*uv-1.;
  float ratio=aDew.w/max(.0001,clip.w);
  float stretch=(1.33+.47*ratio+abs(aState.x-1.));
  if(aState.w>1.5)stretch=max(stretch,(uPole.w+uSuture.x+.262)*(1.+ratio));
  float extent=max(stretch*aDew.w,1.39*abs(clip.w)*uLens.x/uScreen.y);
  clip.xy+=offset*extent/(uLens.x*vec2(uLens.y,1.));
  vDew=aDew;
  vState=aState;
  vStrain=aStrain;
  gl_Position=clip;
}
