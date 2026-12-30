uniform float uLightWidth;
out vec2 vDisc;
flat out vec2 vEnergy;
void main(){
  Parcel point;
  if(!parcel(0.,point)){
    gl_Position=vec4(2.,2.,2.,1.);
    return;
  }
  float r=2.26*uKnots.z;
  vec4 q=uLightVP*vec4(point.p,1.);
  vDisc=position.xy;
  q.xy+=position.xy*(2.*r/uLightWidth);
  vEnergy=vec2(point.life*(.25+.75*point.density)*uKnots.z*.24,dot(point.p-uFocalPoint,uSun));
  gl_Position=q;
}
