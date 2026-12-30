in vec4 rig;
out vec3 vBind;
out vec3 vPos;
out vec3 vNorm;
out vec3 vRestN;
out vec2 vUv;
out vec4 vInfo;
uniform float uBreath;
uniform float uEyelid;
uniform float uShatter;
uniform float uBlink;
void main(){
  mat4 deform=living(rig.x,position);
  vUv=uv;
  vInfo=rig;
  vec3 p=position;
  if(rig.y<.1 || (rig.y<1.5&&uv.x<.179)){
    float rib=(6.08-position.x)*.0625;
    float t=rig.y<.1?1.:mask(.179,.048,uv.x);
    float inhale=mask(.05,.32,rib)*mask(.71,.38,rib)*mask(-.07,-.94,normal.y)*t;
    p+=normal*uBreath*inhale*.027;
  }
  vBind=p;
  vRestN=normal;
  vNorm=normalize(mat3(modelMatrix*deform)*normal);
  vec4 deformed=deform*vec4(p,1.);
  vPos=(modelMatrix*deformed).xyz;
  gl_Position=projectionMatrix*modelViewMatrix*deformed;
}
