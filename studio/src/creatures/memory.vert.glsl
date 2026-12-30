in vec4 rig;
out vec3 vOld;
out vec3 vLight;
out vec3 vView;
out vec4 vTract;
out vec2 vSkin;
out float vDorsal;

void main(){
  mat4 matrix=modelMatrix*living(rig.x,position);
  vec3 p=(matrix*vec4(position,1.)).xyz;
  vec3 eye=(uEye-uGem.xyz)/max(.00001,uGem.w);
  vec3 point=exitFor(eye,p);
  vOld=position;
  vSkin=uv;
  vDorsal=normal.y;
  vLight=normalize(mat3(matrix)*normal);
  vView=normalize(point-p);
  vTract=rig;
  gl_Position=beadGate(point,p,eye);
}
