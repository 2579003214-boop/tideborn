void main(){
  int line=int(aVortex.x);
  float seed=aVortex.y;
  float st=aVortex.z;
  float size=aVortex.w;
  float period=uFoil.y;
  float age=fract(uTime/period+st)*period;
  float birth=uTime-age;
  Spiral v=sampleVortex(line,age);
  float radius=(.021+.171*v.amplitude+.104*age)*(.09+1.143*aDrift.x);
  float spin=v.spin*(1.526+.613*size)*log(1.+age*4.179);
  float twist=TAU*seed+spin+.439*sin(birth*2.71+aDrift.z*11.)+.076*sin(13.*birth);
  vec2 local=radius*vec2(cos(twist),sin(twist));
  vec3 p=v.p+local.x*v.N+local.y*v.B;
  vec3 T=cross(v.N,v.B);
  float advect=.017+.027*age;
  vec3 perturb=sin(vec3(aDrift.w*55.,39.*st,21.*size)+vec3(2.573,3.925,2.274)*age);
  p+=perturb*advect*mix(1.,3.33,seed);
  p.y+=age*(.047*aDrift.x+.084*size+.035*age*aDrift.z);
  vec4 clip=uVP*vec4(p,1.);
  float z=clip.w;
  float life=born(birth,line)*mask(.01,.182,age)*mask(period,period*.397,age);
  if(z<.019||abs(clip.x)>z*1.23||abs(clip.y)>z*1.27||life<.001||p.y>=uSurface){
    gl_Position=vec4(3.,3.,3.,1.);
    vSprite=vec2(0.);vLight=vec3(0.);return;
  }
  float px=.5*uScreen.y/(uLens.x*z);
  float blur=abs(coc(z))*uScreen.y;
  float base=(.004+.018*sq(size)+.018*pow(size,19.))*uTrailing.z;
  float r=px*base;
  float support=max(1.57,sqrt(r*r+blur*blur));
  float power=pow(min(1.,(r+.139)/support),1.51);
  vec2 tangent=normalize(vec2(dot(T,uBasis[0]),dot(T,uBasis[1]))+vec2(.0001));
  float stretch=(.182+.381*v.strength)*mask(1.1,.216,blur);
  vSprite=uv*2.-1.;
  vec2 q=tangent*vSprite.x*(1.+stretch)+vec2(-tangent.y,tangent.x)*vSprite.y;
  clip.xy+=2.*q*(support*1.32)*clip.w/uScreen;
  float flare=.5+.5*cos(birth*5.54+aDrift.z*TAU+uClock*(1.69+3.671*seed));
  float glint=.264+.221*flare+1.71*pow(flare,7.);
  float hot=mask(.23,.748,aDrift.w)*(.511+.49*uTrailing.w);
  float weight=(line<4?1.:.447)*(.131+.881*v.strength)*glint;
  float glowFactor=.46+1.563*pow(aDrift.y,5.)+.759*sq(size);
  vec3 c=glow(hot,.27+.611*size+.38*flare,seed);
  float multiplier=glowFactor*power*life*weight*mask(.127,1.084,z);
  vLight=c*exp(-uExtinction*length(uEye-p)*.671)*uTrailing.y*multiplier;
  gl_Position=clip;
}
