uniform vec3 uGlobe;
out vec3 vPos;
out vec3 vBind;
out vec3 vLocal;
out vec3 vViewer;
out vec3 vNormal;
out vec3 vSeed;
out vec3 vLight;
void main(){
  float side=position.z;
  float az=TAU*uv.x;
  float s=mix(.00001,1.064,uv.y);
  vLocal=vec3(cos(az)*sin(s),sin(az)*sin(s),cos(s));
  vec3 mirror=vec3(1.,1.,side);
  vec3 at=(uGlobe+vLocal*.246)*mirror;
  vBind=at;
  mat4 deform=skin((6.08-at.x)*5.);
  vec4 p=deform*vec4(at,1.);
  vec4 q=modelMatrix*p;
  mat3 orient=mat3(modelMatrix*deform);
  vPos=q.xyz;
  vViewer=normalize(transpose(orient)*(uEye-vPos))*mirror;
  vNormal=normalize(orient*(vLocal*mirror));
  vLight=normalize(transpose(orient)*uSun)*mirror;
  vSeed=normalize(transpose(orient)*(uEmber.xyz-vPos))*mirror;
  gl_Position=projectionMatrix*modelViewMatrix*p;
}
