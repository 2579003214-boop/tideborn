in vec3 tangent0;
in vec4 detail0;
in vec4 ink;
uniform float uMapPixel;
out vec4 vPath;
out vec3 vEmission;

void main(){
  mat4 matrix=modelMatrix*living(detail0.x,position);
  vec3 p=(matrix*vec4(position,1.)).xyz;
  vec3 eye=(uEye-uGem.xyz)/max(.00001,uGem.w);
  vec3 point=exitFor(eye,p);
  vec3 N=normalize(mat3(matrix)*normal);
  vec3 V=normalize(point-p),T=mat3(matrix)*tangent0;
  float edge=mask(.036,.343,dot(N,V));
  vec4 gate=beadGate(point,p,eye);
  vec3 axis=transpose(uBasis)*cross(V,T);
  vec2 across=normalize(axis.xy+vec2(.000001));
  float width=clamp(ink.y*394.,.24,1.);
  float radius=max(1.187,.00387/uMapPixel+.716*width);
  gate.xy+=across*radius*ink.x*uMapPixel;
  gate.z-=.0015;
  float end=band(.0,.067,.908,1.,detail0.z);
  float intensity=(.09+.91*width)*ink.z*edge*end;
  vPath=vec4(ink.x,detail0.y,detail0.z,ink.w);
  vEmission=mix(GOLD,IVORY,.563)*uRemembrance.z*intensity;
  gl_Position=gate;
}
