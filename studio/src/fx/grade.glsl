uniform sampler2D tImage;
uniform sampler2D tBlur;
uniform sampler2D tBloom;
uniform sampler2D tHaze;
uniform vec4 uColor;
uniform vec4 uLensFX;
uniform vec4 uGlow;
uniform vec4 uGate;
uniform vec3 uTint;
uniform vec3 uLift;
uniform float uBlur;

vec3 filmic(vec3 x) {
  x=max(vec3(0.),x);
  // A warm shoulder for small sources, toe kept soft in the blue channel.
  vec3 a=x*(2.24*x+.178);
  vec3 b=x*(2.14*x+.674)+.206;
  vec3 y=a/b;
  return sat(y);
}
vec3 srgb(vec3 x){
  x=max(x,vec3(0.));
  return mix(12.92*x,1.055*pow(x,vec3(1./2.4))-.055,step(.0031308,x));
}
vec3 sharp(vec2 tex){
  vec3 c=texture(tImage,tex).rgb;
  if(uBlur>.5) {
    vec4 b=texture(tBlur,tex);
    c=mix(c,b.rgb,b.a);
  }
  return c;
}
float logL(vec3 c){
  return sqrt(max(0.,dot(c,LUMA)));
}
vec3 resolve(vec2 tex){
  vec2 pixel=1./uScreen;
  vec3 col=sharp(tex);
  float C=logL(col);
  float N=logL(texture(tImage,tex+vec2(0,pixel.y)).rgb);
  float S=logL(texture(tImage,tex-vec2(0,pixel.y)).rgb);
  float E=logL(texture(tImage,tex+vec2(pixel.x,0)).rgb);
  float W=logL(texture(tImage,tex-vec2(pixel.x,0)).rgb);
  float lo=min(C,min(min(E,W),min(N,S)));
  float hi=max(C,max(max(E,W),max(N,S)));
  if(hi-lo<max(.029,.145*hi))return col;
  vec2 grad=vec2(E-W,N-S);
  vec2 dir=vec2(-grad.y,grad.x);
  dir=dir/(max(abs(dir.x),abs(dir.y))+.0001);
  vec2 tap=dir*pixel*.61;
  vec3 side=.5*(sharp(tex+tap)+sharp(tex-tap));
  float m=logL(side);
  float influence=mask(.08,.34,(hi-lo)/(hi+.002))*.58;
  return mix(col,side,influence*mask(lo-.03,lo+.01,m)*mask(hi+.03,hi-.01,m));
}
vec3 glowStreak(vec2 coord) {
  vec3 c=vec3(0);
  vec2 dx=vec2(.0013,0);
  float amp=.165;
  for(int i=0;i<9;i++){
    c+=amp*(texture(tHaze,coord+dx).rgb+texture(tHaze,coord-dx).rgb);
    amp*=.886;
    dx*=1.69;
  }
  return c*vec3(.91,.94,1.);
}
void main(){
  vec2 q=vUv-.5;
  vec2 aspect=vec2(1.,1./uLens.y);
  float r2=dot(q*aspect,q*aspect);
  vec2 p=q*(1.+uLensFX.y*(r2-.27))+.5;
  vec2 disp=q*uLensFX.x*r2*5.1;
  vec3 c=resolve(p);
  if(uLensFX.x>0.){
    c.r=mix(c.r,sharp(p+disp).r,.58);
    c.b=mix(c.b,sharp(p-disp).b,.58);
  }
  vec3 bloom=texture(tBloom,p).rgb;
  c+=uGlow.x*bloom;
  if(uGlow.z>.0001)c+=glowStreak(p)*uGlow.z;
  c+=uGlow.y*(texture(tHaze,p).rgb*vec3(1.12,.91,.83));
  c+=optics(p);
  float vignette=max(0.,1.-uLensFX.w*dot(q,q*vec2(2.74,1.68)));
  c*=vignette;
  c=filmic(c*uColor.x*uTint);
  float luma=luminance(c);
  c=mix(vec3(luma),c,uColor.z);
  c=max(vec3(0.),c+uLift*sq(1.-sat(luma)));
  c=srgb(c);
  c=clamp((c-.34)*uColor.w+.34,0.,1.)*uColor.y;
  float frame=floor(uTime*24.);
  vec2 px=gl_FragCoord.xy;
  float fine=blue(px+vec2(71.,33.)*frame);
  float noise=textureLod(uRand,(px+vec2(14.,29.)*frame)/256.,0.).b;
  float grain=(fine+noise-1.)*uLensFX.z;
  c+=grain*(.72+.36*sqrt(max(0.,luma)));
  c=mix(c,vec3(1.,.962,.85),uGate.y);
  c*=uGate.x;
  color=vec4(sat(c),1.);
}
