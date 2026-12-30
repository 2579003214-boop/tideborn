uniform vec4 uDomain;
uniform vec4 uBreakBand;
uniform vec2 uHeading;
uniform vec4 uShelter;
out vec3 vWorld;
out vec2 vGrid;
out vec2 vTilt;
out vec4 vWave;
out vec2 vWhite;
void main(){
  float r=uDomain.x*(exp(uv.y*uDomain.y)-1.);
  if(uBreakBand.x>0.){
    // The normal outward logarithmic grid is too coarse across a thin
    // advancing crest. Concentrate two thirds of the radii at the breach.
    vec4 ring=uBreakBand;
    if(uv.y<.167)r=uDomain.x*(exp(uv.y/.167*ring.z)-1.);
    else if(uv.y<.796)r=mix(ring.x,ring.y,(uv.y-.167)/.629);
    else r=(ring.y+uDomain.x)*exp((uv.y-.796)/.204*ring.w)-uDomain.x;
  }
  float a=(2.*uv.x-1.)*uDomain.z;
  vec2 aim=vec2(-uHeading.y,uHeading.x)*sin(a)+uHeading*cos(a);
  vec2 p=uEye.xz+r*aim;
  vec2 dh;vec3 d;
  groundSwell(p,d,dh);
  float roll=d.y;
  float foam=.0;
  if(uWaving>.5){
    mat2 mid=oceanBasis(uTwist.xy);
    vec2 uv0=spectralUV(p,uPeriod.x);
    vec2 uv1=spectralUV(mid*p,uPeriod.y);
    float footprint=max(.0001,r*uDomain.w);
    float coarse=clamp(log2(footprint*128./uPeriod.x),.0,5.);
    float fine=clamp(log2(footprint*128./uPeriod.y),.0,5.);
    vec4 swell=textureLod(tSwell,uv0,coarse),wave=textureLod(tSea,uv1,fine);
    d+=swell.xyz;
    d.xz+=wave.xz*mid;
    d.y+=wave.y;
    foam=swell.w+.53*wave.w;
  }
  vec2 ring;
  d.y+=rippleSurface(p,ring);
  dh+=ring;
  vWhite=vec2(0.);
  if(uFlood.x>.001)vWhite=breachWake(p,d,dh);
  float absorb=mask(1540.,124.,r);
  if(uPool.w>.001){
    float calm=mask(uPool.z,uPool.w,distance(p,uPool.xy));
    if(uSurge.w>.0)calm=mix(calm,mask(uShelter.z,uShelter.w,distance(p,uShelter.xy)),uSurge.w);
    absorb*=calm;
  }
  d*=absorb;
  if(uCalm.w>.0001){
    float r=distance(p,uCalm.xy)/uCalm.z;
    d.y+=waveProfile(r).x*uCalm.z;
  }
  vec3 p0=vec3(p.x,uSurface,p.y);
  vec3 world=p0+d;
  vWorld=world;
  vGrid=p;
  vTilt=dh*absorb;
  vWave=vec4(foam,d.y,roll,absorb);
  gl_Position=uVP*vec4(world,1.);
}
