// A single texel records the visible area around the optical highlight.
// Optical depth blocks the ghost when the whale crosses the disc. The
// radiance test also responds to clouds passing over the sun.
uniform sampler2D tDepth;
uniform sampler2D tRaw;
uniform vec3 uSunPin;
void main(){
  vec4 proj=uVP*vec4(uSunPin,0.);
  color=vec4(0.);
  if(proj.w<=0.)return;
  vec2 center=proj.xy*(.5/proj.w)+.5;
  vec2 radii=vec2(1./uLens.y,1.)*(uSunSize*.066)/(max(.1,proj.w)*uLens.x);
  float seen=0.;
  float weight=0.;
  float radiance=0.;
  vec2 spoke=vec2(.71934,.69466);
  for(int i=0;i<73;i++){
    float r=sqrt((float(i)+.53)/73.);
    vec2 p=center+r*spoke*radii;
    spoke=mat2(-.73736888,.67549029,-.67549029,-.73736888)*spoke;
    float onGate=step(max(abs(p.x-.5),abs(p.y-.5)),.5);
    float nearAxis=(1.-r*r*.72)*onGate;
    float visible=step(.99999991,textureLod(tDepth,p,0.).r);
    float l=luminance(textureLod(tRaw,p,0.).rgb);
    weight+=nearAxis;
    seen+=visible*nearAxis;
    radiance+=visible*nearAxis*mask(.139,1.184,l);
  }
  float power=(.184*seen+.816*radiance)/max(1.,weight);
  color=vec4(sat(power),0.,0.,1.);
}
