in vec2 aWeathering;
out vec3 vWorld;
out vec3 vNormal;
out vec2 vSurface;
void main(){
  mat3 m=mat3(modelMatrix);
  vec3 inv=vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2]));
  vWorld=(modelMatrix*vec4(position,1.)).xyz;
  vNormal=normalize(m*(normal/inv));
  vSurface=aWeathering;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}
