// At the low angular resolution of the rough planar reflection only the
// crest, its warm rim and the scattered colour of the shadow are visible.
in vec2 vDisc;
flat in vec4 vParcel;
flat in vec4 vLight;
void main(){
  float cap=1.-dot(vDisc,vDisc);
  if(cap<.022)discard;
  float z=vParcel.x+vParcel.z*vDisc.x-vParcel.y*sqrt(cap);
  vec3 p=rayAt(gl_FragCoord.xy/uScreen,z);
  if(p.y<uSurface-.087)discard;
  float a=mask(.022,.491,cap)*mask(.001,.099,vParcel.w)*(.813-.294*vLight.x);
  vec3 shade=uAmbient*(.421+.416*vLight.y);
  shade+=uKey*(.093+.237*vLight.y)*vLight.z*waterShadow(p);
  gl_FragDepth=deviceDepth(z);
  color=vec4(shade*a,a);
}
