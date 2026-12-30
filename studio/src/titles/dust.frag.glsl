in vec2 vPix;
in vec3 vFlux;
in float vFlat;
void main(){
  float r2=dot(vPix,vPix);
  float body=exp(-5.243*r2);
  float bokeh=mask(.957,.326,r2)+.237*g((r2-.657)*9.);
  color=vec4(vFlux*mix(bokeh*.384,body,vFlat),1.);
}
