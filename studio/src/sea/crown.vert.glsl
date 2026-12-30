uniform sampler2D tAxis;
out vec3 vWorld;
out vec3 vLocal;
out vec3 vNormal;
out vec4 vLip;
void main(){
  int ix=int(uv.y*float(textureSize(tAxis,0).x-1)+.5);
  vec4 line=texelFetch(tAxis,ivec2(ix,0),0);
  float a=TAU*uv.x;
  vec4 b=corrugation(a);
  vec2 axis=vec2(cos(a),sin(a));
  vec2 chart=line.xy;
  vec3 p=fold(chart,axis,b);
  // Transform both tangents with the actual deformation gradient.
  float da=.00984;
  vec3 s=fold(chart,spin(da)*axis,corrugation(a+da))-fold(chart,spin(-da)*axis,corrugation(a-da));
  vec3 t=fold(chart+.011*line.zw,axis,b)-fold(chart-.011*line.zw,axis,b);
  vec3 n=normalize(cross(s,t)+UP*.000000001);
  vNormal=chart.x<.002?UP:n;
  vLocal=p;
  vWorld=uChalice.xyz+uChalice.w*p;
  vLip=vec4(chart,b.z,b.w);
  gl_Position=uVP*vec4(vWorld,1.);
}
