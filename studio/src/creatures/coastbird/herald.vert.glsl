in vec4 aFeather;
in float aStation;
out vec3 vWorld;
out vec3 vWingNormal;
out vec3 vLocal;
out float vShoulder;
out vec4 vPlume;
out vec2 vVane;
uniform vec4 uTemper;
void main(){
  vec3 p=position;
  float kind=aFeather.x;
  if(kind>7.5&&kind<9.5){
    float lid=1.-uTemper.z;
    p.y=mix(p.y,.0167,lid*(kind<8.5?.96:.94));
    p.z-=aFeather.y*lid*.00218;
  }
  mat4 pose=skin(aStation);
  vec4 q=pose*vec4(p,1.);
  vWorld=(modelMatrix*q).xyz;
  vec3 up=mat3(pose)*normal;
  // Round off the lesser coverts into the mantle. This is evaluated
  // after posing so the shoulder stays soft at either end of the stroke.
  vec3 rho=vec3((q.x+.019)/.184,(q.y+.01)/.064,q.z/.0571);
  vShoulder=mask(.5,1.,kind)*mask(5.5,5.,kind)*mask(1.244,.978,length(rho));
  vec3 mantle=normalize(rho*vec3(.31,.91,1.)+vec3(.0001));
  up=normalize(mix(up,dot(up,mantle)<0.?-mantle:mantle,vShoulder*.786));
  vWingNormal=normalize(mat3(modelMatrix)*up);
  vLocal=position;
  vPlume=aFeather;
  vVane=uv;
  gl_Position=projectionMatrix*modelViewMatrix*q;
}
