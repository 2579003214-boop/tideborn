in vec2 vSprite;
in vec3 vRadiance;
in vec3 vBlur;
in vec3 vShape;
void main(){
  vec2 p=vSprite;
  float r2=dot(p,p);
  if(r2>1.)discard;
  float flick=.5+.5*cos(p.x*11.3+p.y*6.7+vShape.y*TAU);
  float dotShape=exp(-r2*mix(4.4,3.7,vBlur.z))*(1.+vBlur.z*(flick-.39)*.46);
  float disc=mask(.78,.28,r2)*(.406+.149*g((r2-.40)*9.7));
  float feather=mix(dotShape,disc,vBlur.x);
  color=vec4(vRadiance*feather,vBlur.y*feather);
}
