// In drop radii, the apex is the zero of the meridian coordinate.
// The two halves of the thread have a shared tangent at the waist.
// Their rounded ends withdraw independently once the waist reaches zero.
uniform vec4 uPole;        // drop-to-pin axis, distance to undisturbed cap
uniform vec4 uSuture;      // cap to vane, fibre radius, pinch, recoil

float connection(vec3 p){
  vec3 axis=uPole.xyz;
  float along=dot(p,axis);
  float radial=length(p-axis*along);
  float y=along-uPole.w;
  float h=uSuture.x,r=uSuture.y;
  float closing=uSuture.z,recoil=uSuture.w;
  float waist=min(.484*h,h);
  float a=mix(waist,-.19,recoil),b=mix(waist,h,recoil);
  float end=mix(.791*(1.-closing),.776,sqrt(recoil));
  float lo=clamp(y,-.211,a),hi=clamp(y,b,h);
  float u=sat((a-lo)/max(.023,a+.211));
  float v=sat((hi-b)/max(.023,h-b));
  float bottom=r*mix(end,1.96,u*u);
  float top=r*mix(end,1.071,cubic1(v));
  float root=length(vec2(radial,y-lo))-bottom;
  float bud=length(vec2(radial,y-hi))-top;
  return min(root,bud);
}
float joinedWater(vec3 p,vec3 scale,out float seam){
  vec3 q=p*scale,grad;
  // Continue monotonically above the highest admissible root of the
  // octupole. Its polynomial continuation would fold back on itself.
  float excess=max(0.,q.y-1.206);
  q.y-=excess;
  float field=surface(q,grad);
  float bead=(field+excess*max(.386,grad.y))/max(.658,length(grad*scale));
  float line=connection(p);
  float k=min(.244,1.91*uSuture.y)*mask(1.,.68,uSuture.w)+.00001;
  float h=sat(.5+.5*(bead-line)/k);
  seam=h;
  return mix(bead,line,h)-k*h*(1.-h);
}
float joinedWater(vec3 p,vec3 scale){
  float ignored;
  return joinedWater(p,scale,ignored);
}
vec3 collarNormal(vec3 p,vec3 scale){
  const vec2 q=vec2(.000873,-.000873);
  vec3 d=q.xyy*joinedWater(p+q.xyy,scale)
        +q.yyx*joinedWater(p+q.yyx,scale)
        +q.yxy*joinedWater(p+q.yxy,scale)
        +q.xxx*joinedWater(p+q.xxx,scale);
  return normalize(d);
}
bool joinPole(vec3 eye,vec3 D,vec3 scale,inout float rayT,inout vec3 P,inout vec3 N){
  // Restrict the supplemental march to a tiny region around the apex.
  float h=uSuture.x;
  vec3 centre=uPole.xyz*(uPole.w+.5*h);
  float r=.604+.5*abs(h);
  vec3 v=centre-eye;
  float t=dot(v,D);
  vec3 off=v-t*D;
  float chord=r*r-dot(off,off);
  if(chord<=.0)return false;
  float span=sqrt(chord);
  float a=t-span,b=t+span;
  if(rayT>0.)b=min(b,rayT+.0019);
  if(b<a)return false;
  for(int k=0;k<52;k++){
    vec3 p=eye+D*a;
    float alpha;
    float delta=joinedWater(p,scale,alpha);
    if(delta<.000473){
      if(alpha<.0001)return false;
      rayT=a;P=p;
      N=collarNormal(p,scale);
      return true;
    }
    a+=max(.00037,delta*.726);
    if(a>b)break;
  }
  return false;
}
float collarChord(vec3 p,vec3 I,vec3 scale,out vec3 N){
  float a=.00261;
  for(int k=0;k<45;k++){
    float depth=-joinedWater(p+I*a,scale);
    if(depth<.00041)break;
    a+=max(.000369,.708*depth);
  }
  N=collarNormal(p+I*a,scale);
  return a;
}
