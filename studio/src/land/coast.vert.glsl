in vec2 aWeathering;
out vec3 vWorld;
out vec3 vNormal;
out vec2 vWeather;
void main(){
  vWorld=(modelMatrix*vec4(position,1.)).xyz;
  vNormal=normalize(transpose(inverse(mat3(modelMatrix)))*normal);
  vWeather=aWeathering;
  gl_Position=uVP*vec4(vWorld,1.);
}
