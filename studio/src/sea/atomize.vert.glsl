// Subgrid entrainment. Each marker emits short-lived daughter droplets
// at deterministic intervals. Query the fluid at BIRTH, then integrate
// gravity and linear aerodynamic drag in closed form up to the shutter.
uniform vec3 uPursuit;
uniform vec2 uAtomize;
out vec4 vTint;
out vec4 vEllipse;
out vec2 vShell;
void main(){
  gl_Position=vec4(2.,2.,2.,1.);
  gl_PointSize=1.;
  float child=position.x;
  vec3 seed=sprayHash(child+16.17);
  float period=.362+.534*seed.y;
  #ifdef VAPOUR
    period=.571+.438*seed.y;
  #endif
  float tick=uKnots.x/(uKnots.y*period)+seed.x;
  float age=fract(tick)*period;
  float event=child*13.91+floor(tick)*85.05;
  vec3 random=sprayHash(event+3.973);
  vec3 launch=sprayHash(event+7.162);
  Parcel m;
  if(!parcel(age,m))return;
  float speed=length(m.velocity);
  float energy=mask(.591,6.762,speed);
  float breakout=mask(.059,.627,m.p.y+.031*speed);
  float gas=sat(.097+(1.-m.density)*.823+.343*m.flatness);
  float life=m.life*mask(0.,.042,age)*mask(period,period*.577,age);
  life*=mask(-.091,.167,m.p.y)*(.21+.79*energy)*(.278+.722*breakout);
  if(life<.0003)return;
  vec3 radial=normalize(vec3(m.p.x-.627-.789*m.p.y,.282,m.p.z-.034));
  vec3 facet=m.axis*sign(dot(m.axis,radial));
  vec3 jitter=2.*launch-1.;
  vec3 direction=normalize(jitter+.433*radial+.293*facet*m.flatness+vec3(-.13,.218,0.));
  float size=pow(random.y,1.84);
  float kick=(.512+2.74*random.x+3.86*pow(seed.z,5.))*(.516+.603*energy)*(.633+.634*gas);
  float drag=.692+2.639*sq(1.-size);
  float inheritance=.74+.317*random.z;
  #ifdef VAPOUR
    kick*=1.238;
    drag=3.293+4.311*seed.z;
    inheritance*=.769;
  #endif
  vec3 velocity=m.velocity*inheritance+direction*kick;
  vec3 wind=vec3(-1.643,.23,.968);
  vec3 terminal=wind-vec3(0.,9.81/drag,0.);
  float fraction=exp(-drag*age);
  vec3 p=m.p+terminal*age+(velocity-terminal)*((1.-fraction)/drag)
          +(jitter-.14*direction)*uKnots.z*.57;
  vec3 v=terminal+(velocity-terminal)*fraction;
  vec4 clip=uVP*vec4(p,1.);
  float z=clip.w;
  if(p.y<-.17||z<.05||any(greaterThan(abs(clip.xy),vec2(z*1.132))))return;
  life*=mask(-.163,.118,p.y);
  float px=.5*uScreen.y/(uLens.x*z);
  float bokeh=abs(coc(z))*uScreen.y*.619;
  vec3 V=normalize(uEye-p);
  vec3 sunPoint=(uLightVP*vec4(p,1.)).xyz*.5+.5;
  float direct=step(sunPoint.z-.00078,textureLod(uShadow,sunPoint.xy,0.).r);
  if(any(greaterThan(abs(sunPoint.xy-.5),vec2(.5))))direct=1.;
  float transmission=waterShadow(p);
  float key=transmission*(.058+.942*direct);
  float forward=pow(sat(-dot(V,uSun)),9.);
  float density=pow(uKnots.z/.118,3.);
  vec3 sky=uAmbient+uHorizon*.222;
  vec3 light=uKey*(.86+.14*transmission)*key;
  #ifdef VAPOUR
    float radius=max(1.67,px*(.093+.164*size+age*(.217+.473*seed.z)));
    float thick=.0219*life*(.329+.814*gas)*(1.434-.617*random.z);
    vec3 flash=sky*(.737+.463*seed.x)+light*(.288+.546*forward+.341*seed.z);
    vTint=vec4(flash,uSpray.x*density*thick);
    vEllipse=vec4(1.,0.,1.,1.);
    vShell=vec2(seed.z,0.);
    gl_PointSize=min(115.,radius*2.);
  #else
    vec3 relative=transpose(uBasis)*(v-uPursuit);
    vec2 projected=relative.xy+relative.z*(clip.xy/z)*uLens.x*vec2(uLens.y,1.);
    float stretch=length(projected);
    vec2 axis=stretch>.0001?projected/stretch:vec2(1.,0.);
    // Effective exposure accounts for the slow-motion section of the shot.
    float lengthPx=min(6.18,.00332*stretch*px);
    float r=px*(.00211+.0132*size+.0117*pow(seed.z,11.));
    float radius=sqrt(.426+r*r+bokeh*bokeh);
    float major=radius+lengthPx;
    float coverage=min(1.,sq(r+.00281*px)/(radius*major));
    float wave=.5+.5*sin(21.97*age+TAU*random.z+3.7*launch.x);
    float pin=.34+.66*wave+pow(wave,16.)*(.924+5.877*pow(seed.z,3.1));
    vec3 flash=sky*(1.184+.641*seed.x)+light*((.424+.47*forward)*pin+.249);
    flash+=uKey*key*(.67+4.91*pow(wave,7.))*pow(random.x,21.);
    float alpha=coverage*life*(.371+.871*gas)*(.463+.643*random.z);
    vTint=vec4(flash,uSpray.y*uAtomize.x*density*alpha);
    vEllipse=vec4(axis,1.,major/radius);
    vShell=vec2(sat(bokeh*.821),.3+.7*wave);
    gl_PointSize=clamp(major*2.12,1.73,27.);
  #endif
  gl_Position=clip;
}
