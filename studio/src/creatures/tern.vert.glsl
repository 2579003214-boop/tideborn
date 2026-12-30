in vec2 aTract;
in vec4 aBird;
in vec4 aFrame;
in vec4 aWingbeat;
in vec4 aRelease;
out vec3 vWorld;
out vec3 vNormal;
out vec3 vLocal;
out vec3 vPlume;
out vec3 vRelease;
vec3 orientation(vec4 q,vec3 p){
  return p+2.*cross(q.xyz,cross(q.xyz,p)+q.w*p);
}
vec3 flightSpan(float pitch,float sweep){
  return vec3(sin(sweep),sin(pitch)*cos(sweep),cos(pitch)*cos(sweep));
}
float hinge(float z,float joint,float feather){
  float d=z-joint;
  return d<-feather?.0:d>feather?d:sq(d+feather)/max(.00001,4.*feather);
}
void articulate(float side,float phase,float stroke,float trim,float bank,inout vec3 p,inout vec3 n){
  float span=abs(p.z)-.018;
  float glide=1.-stroke;
  float time=phase+side*.075*bank;
  float up=mask(-.25,.62,cos(time));
  float lift=.137*trim+bank*side*.117;
  float root=.238+.664*sin(time)*stroke+lift;
  float elbow=.191+.885*sin(time-.394)*stroke+lift;
  float wrist=-.109+(.99*sin(time-.714)-.23*up)*stroke+lift;
  float primaries=-.223+(1.028*sin(time-.951)-.197*up)*stroke+lift;
  vec3 a=flightSpan(root,-.137*up*stroke);
  vec3 b=flightSpan(elbow,.117*up*stroke);
  vec3 c=flightSpan(wrist,-.215*up*stroke-.044*glide);
  vec3 d=flightSpan(primaries,-.316*up*stroke-.039);
  vec3 offset=a*span+(b-a)*hinge(span,.148,.047)+(c-b)*hinge(span,.337,.053)
      +(d-c)*hinge(span,.543,.09);
  vec3 z=a+(b-a)*mask(.101,.195,span)+(c-b)*mask(.284,.39,span)+(d-c)*mask(.453,.633,span);
  z=normalize(z);
  vec3 y=normalize(cross(z,vec3(1.,0.,0.)));
  vec3 x=cross(y,z);
  float twist=stroke*cos(time-.489)*(-.036+.498*span)+.041*trim;
  vec2 xy=spin(twist)*p.xy;
  p=offset+x*xy.x+y*xy.y+vec3(.0,.0,.018);
  n.z*=side;
  n.xy=spin(twist)*n.xy;
  n=normalize(mat3(x,y,z)*n);
  p.z*=side;n.z*=side;
}
vec3 wingPose(vec4 root,vec4 attitude,vec4 drive,out vec3 N){
  vec3 p=position;
  vec3 n=normal;
  float phase=drive.x,stroke=drive.y;
  float wing=abs(aTract.x);
  if(wing>.5&&wing<1.5)articulate(sign(aTract.x),phase,stroke,drive.z,drive.w,p,n);
  if(wing>1.5&&wing<2.5){
    float flex=(.163*drive.z+.092*stroke*sin(phase-.461))*aTract.y;
    vec3 anchor=vec3(-.127,0.,0.);
    p.xy=spin(flex)*(p-anchor).xy+anchor.xy;
    n.xy=spin(flex)*n.xy;
    p.z+=.027*drive.w*aTract.y;
  }
  float lift=-.011*sin(phase-.53)*stroke;
  p.y+=lift;
  N=orientation(attitude,n);
  return orientation(attitude,p*root.w)+root.xyz;
}
void main(){
  vWorld=wingPose(aBird,aFrame,aWingbeat,vNormal);
  vLocal=position;
  vPlume=vec3(abs(aTract.x),uv);
  vRelease=aRelease.xyz;
  gl_Position=uVP*vec4(vWorld,1.);
#ifdef EXPOSURE
  vec3 n;
  vAtClose=uAtClose*vec4(wingPose(aEndPoint,aEndFrame,aEndGesture,n),1.);
#endif
}
