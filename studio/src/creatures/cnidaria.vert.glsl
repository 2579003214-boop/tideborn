in vec4 aCup;
in vec4 aTilt;
in vec4 aCycle;
in vec4 aForm;
in float aRelay;
uniform highp sampler2D tLumen;
out vec2 vRelay;
out vec3 vWorld;
out vec3 vNorm;
out vec2 vUV;
out vec4 vFire;
out vec4 vRhythm;

// Two 16-bit arrival clocks at each material point. The two channels
// are linear in seconds, so interpolation across byte carries is exact.
vec2 impulse(float radians,float s){
  if(aRelay==.0)return vec2(0.);
  vec2 st=vec2(radians/TAU+.5/192.,(.5+s*80.)/81.);
  vec4 code=textureLod(tLumen,st,0.);
  vec2 word=aRelay>0.?code.rg:code.ba;
  return vec2(dot(word,vec2(256.,1.)/257.)-.1,1.);
}

vec3 poseOf(vec3 v) {
  return v+2.*cross(aTilt.xyz,cross(aTilt.xyz,v)+aTilt.w*v);
}
vec3 globalPoint(vec3 v){return aCup.xyz+aCup.w*poseOf(v);}
void tissue(vec3 p,vec3 n,vec2 st){
  vWorld=globalPoint(p);
  vNorm=normalize(poseOf(n));
  vUV=st;
  vFire=vec4(aCycle.x,aCycle.y,aCycle.z,aForm.w);
  float z=viewZ(vWorld);
  float px=.5*aCup.w*uScreen.y/max(.001,uLens.x*z);
  vRhythm=vec4(aCycle.w,px,aCup.w,z);
  gl_Position=uVP*vec4(vWorld,1.);
}
// Approximately preserve meridional length under the muscular contraction.
// A phase delay lets the rim complete a stroke after the apex.
vec3 contour(float angle,float t,float phase){
  float h=aCycle.z*TAU;
  float v=t*t;
  float c=.5+.5*cos(phase-.72*v+.044*sin(angle*4.+h)*v);
  c*=c;
  float alpha=1.394+.523*c;
  float arm=1.396/alpha;
  float r=arm*sin(alpha*t)+(.034-.043*c)*v*t-.041*p4(v)*v;
  float y=.847*arm*(cos(alpha*t)-cos(alpha))+.129*(1.-v)-.068*p4(v);
  float scallop=.023*cos(8.*angle)+.011*cos(16.*angle+.241*sin(angle*8.+h));
  float bulge=.023*sin(angle*4.+h)+.017*sin(angle*3.+phase-.41*h);
  float w=1.+bulge*v+p4(v)*(scallop+.006*sin(32.*angle));
  return vec3(r*w*cos(angle),y+.041*v*sin(3.*angle+phase-h)+p4(v)*scallop,r*w*sin(angle));
}
vec3 exumbrella(float angle,float t){return contour(angle,t,aCycle.x);}
