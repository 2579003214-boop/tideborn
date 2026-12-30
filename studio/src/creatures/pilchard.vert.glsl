in float aTissue;
in vec4 aOrigin;
in vec4 aQuat;
in vec4 aSwim;
in vec4 aScale;
out vec3 vPoint;
out vec3 vN;
out vec3 vLocal;
out vec3 vT;
out vec3 vSkin;
flat out vec4 vRank;
flat out vec3 vCenter;
vec3 frame(vec4 q,vec3 p){
  return p+2.*cross(q.xyz,cross(q.xyz,p)+q.w*p);
}
// The anterior body is stiff. As the wave passes down the trunk,
// the caudal peduncle transmits its lateral momentum into the tail.
vec3 swimPose(vec4 root,vec4 attitude,vec4 swim,out vec3 N,out vec3 T){
  float phase=swim.x;
  float drive=swim.y;
  float turn=swim.z;
  float shape=swim.w;
  float stripe=aScale.x;
  float variability=aScale.y;
  vec3 p=position;
  float tall=.872+.218*shape;
  p.y*=tall;
  p.z*=variability;
  vec3 n=normalize(normal/vec3(1,tall,variability));
  float s=.5-p.x;
  if(aTissue==3.){
    p.z+=sign(p.z)*uv.y*(.021+.012*sin(phase*1.056+uv.x)+drive*.009+turn*.013);
  }
  float omega=6.476+.391*stripe;
  float beat=phase-omega*s;
  float w=sin(beat),c=cos(beat);
  float amp=(.0041-.009*s+.031*s*s+.087*s*s*s)*drive;
  float dam=(-.009+.062*s+.261*s*s)*drive;
  float shift=amp*w-.124*turn*s*s;
  float slope=amp*c*omega-w*dam+.248*turn*s;
  float foreshorten=.055*drive*drive*s*s*s*s;
  float soften=inversesqrt(1.+slope*slope);
  p.x+=foreshorten-p.z*slope*soften;
  p.z=p.z*soften+shift;
  p.y+=drive*.006*sin(beat+.52)*s*s;
  n.xz=vec2(n.x-n.z*slope,n.z+n.x*slope)*soften;
  N=frame(attitude,n);
  T=frame(attitude,vec3(soften,0.,slope*soften));
  return frame(attitude,p)*root.w+root.xyz;
}
void main(){
  vPoint=swimPose(aOrigin,aQuat,aSwim,vN,vT);
  vLocal=position;
  vSkin=vec3(uv,aTissue);
  vRank=vec4(aSwim.w,aScale.xyz);
  vCenter=aOrigin.xyz;
  gl_Position=uVP*vec4(vPoint,1.);
#ifdef EXPOSURE
  vec3 n,t;
  vAtClose=uAtClose*vec4(swimPose(aEndPoint,aEndFrame,aEndGesture,n,t),1.);
#endif
}
