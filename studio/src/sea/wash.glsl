// Two bilateral sweeps. Follow the scale of the real water kernel, preserving
// the silhouette and preventing foreground sheets from bleeding into the back.
uniform sampler2D tCap;
uniform vec2 uAlong;
uniform vec4 uKnots;
void main(){
  ivec2 center=ivec2(gl_FragCoord.xy);
  vec4 old=texelFetch(tCap,center,0);
  color=old;
  if(old.a==0.)return;
  float z=max(.187,old.x+uFocus.x);
  float arc=uKnots.z*uScreen.y/(2.*uLens.x*z);
  float disc=clamp(arc*.29,.87,3.79);
  float limit=1./(.029+1.411*uKnots.z);
  float sum=1.;
  vec3 weighted=old.xyz;
  for(int j=-6;j<=6;j++){
    if(j==0)continue;
    float k=float(j);
    ivec2 texel=center+ivec2(round(uAlong*(k*disc)));
    vec4 sampleHere=texelFetch(tCap,clamp(texel,ivec2(0),ivec2(uScreen)-1),0);
    float q=k*.292;
    float e=(sampleHere.x-old.x)*limit;
    float weight=step(.01,sampleHere.a)*exp(-(q*q+e*e));
    weighted+=sampleHere.xyz*weight;
    sum+=weight;
  }
  color=vec4(weighted/sum,old.w*sat(sum*.1714));
}
