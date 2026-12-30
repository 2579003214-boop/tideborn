out vec2 vDisc;
flat out vec4 vParcel; // camera depth, cap height, depth tilt, areal mass
flat out vec4 vLight;  // density, entrained air, transmission, velocity
void main(){
  Parcel m;
  if(!parcel(0.,m)){
    gl_Position=vec4(2.,2.,2.,1.);
    return;
  }
  float d=m.density;
  float intact=mask(.123,.491,d);
  float life=mask(-.107,.119,m.p.y)*m.life*uPlume.x;
  if(intact*life<.011){
    gl_Position=vec4(2.,2.,2.,1.);
    return;
  }
  vec3 rand=sprayHash(1.853);
  float size=uKnots.z*(.894+.268*d)*uPlume.y*(.935+.13*rand.x);
  size*=sqrt(life*intact);
  // Orthographic projection of an oblate spheroid in the local ray frame.
  // The projected axes, tilted depth plane and central chord are analytic.
  vec3 ax=transpose(uBasis)*m.axis;
  float proj=length(ax.xy);
  vec2 T=proj<.0001?vec2(1.,0.):ax.xy/proj;
  vec2 B=vec2(-T.y,T.x);
  float flatten=1.-.673*m.flatness;
  float stretch=inversesqrt(.493+.507*flatten);
  float radius=size*stretch;
  float delta=flatten*flatten-1.;
  float xaxis=sqrt(1.+delta*proj*proj);
  float tilt=-radius*delta*ax.z*proj/xaxis;
  vec2 offset=(T*(position.x*xaxis)+B*position.y)*radius;
  vec3 center=m.p+uBasis*vec3(offset,0.);
  vDisc=position.xy;
  float area=radius*radius*xaxis;
  float mass=life*intact*intact*uKnots.z*sat(sq(uKnots.z)/area*1.088);
  vParcel=vec4(viewZ(m.p),radius*flatten/xaxis,tilt,mass);
  float rate=length(m.velocity);
  float bubbles=sat(.052+.651*(1.-d)+.24*m.flatness+.29*(rand.y-.5)
    +.234*mask(1.98,.12,m.p.y)+.15*mask(11.9,16.,rate));
  vec3 sunPoint=(uLightVP*vec4(m.p,1.)).xyz*.5+.5;
  float direct=step(sunPoint.z-.00047,textureLod(uShadow,sunPoint.xy,0.).r);
  if(any(greaterThan(abs(sunPoint.xy-.5),vec2(.5))))direct=1.;
  vLight=vec4(d,bubbles,direct,rate);
  gl_Position=uVP*vec4(center,1.);
}
