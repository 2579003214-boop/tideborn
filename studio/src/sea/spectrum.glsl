// Four periodic attachments. Two displacement patches, both their
// gradients, then the short-wave normal and its variance for roughness.
layout(location=1) out vec4 ripples;
layout(location=2) out vec4 slopes;
layout(location=3) out vec4 micro;
uniform sampler2D tWork;
uniform vec3 uPeriod;
uniform vec3 uStrength;
uniform vec3 uChop;
const int N=128;
vec4 raw(ivec2 q,int band){
  return texelFetch(tWork,(q&(N-1))+ivec2(band*N,0),0)*(uStrength[band]/1024.);
}
void field(in int band,in ivec2 p,out vec4 displacement,out vec2 slope){
  float chop=uChop[band];
  float h=uPeriod[band]*2./float(N);
  vec3 amplitude=vec3(chop,1.,chop);
  vec4 a=raw(p,band);
  vec3 x=(raw(p+ivec2(1,0),band).zxw-raw(p-ivec2(1,0),band).zxw)*amplitude;
  vec3 z=(raw(p+ivec2(0,1),band).zxw-raw(p-ivec2(0,1),band).zxw)*amplitude;
  x.x+=h;z.z+=h;
  vec3 normal=cross(z,x);
  float jacobian=normal.y/(h*h);
  slope=clamp(-normal.xz/max(h*h*.284,normal.y),vec2(-2.),vec2(2.));
  float convergence=a.y*TAU*12./uPeriod[band];
  displacement=vec4(a.zxw*amplitude,.765*(1.-jacobian)+.235*convergence);
}
void main(){
  ivec2 p=ivec2(gl_FragCoord.xy);
  vec4 d0,d1,d2;vec2 s0,s1,s2;
  field(0,p,d0,s0);
  field(1,p,d1,s1);
  field(2,p,d2,s2);
  color=d0;ripples=d1;
  slopes=vec4(s0,s1);
  micro=vec4(s2,d2.w,dot(s2,s2));
}
