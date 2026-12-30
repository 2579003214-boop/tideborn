in vec4 vDew;
in vec4 vState;
in vec4 vStrain;
uniform vec4 uTouch;
uniform vec4 uShiver;
uniform vec4 uThreads[40];
uniform float uFilaments;
uniform sampler2D tSwimmer;
uniform vec4 uRemembrance;
uniform vec2 uLean;
bool joinPole(vec3 eye,vec3 D,vec3 scale,inout float rayT,inout vec3 P,inout vec3 N);
float collarChord(vec3 p,vec3 I,vec3 scale,out vec3 N);

// Perturb an incompressible quadrupole by the lower capillary modes. Both
// refraction interfaces use the analytic gradient of the same function.
float surface(vec3 q,out vec3 grad){
  if(vState.w>1.5)q.xz-=uLean*q.y;
  float f=brine(q,vec4(vState.yz,vStrain.xy),grad);
  if(vState.w>1.5)grad.y-=dot(grad.xz,uLean);
  if(vState.w>.5 && uTouch.w>.0001){
    vec3 direction=uTouch.xyz;
    float t=dot(direction,q);
    vec3 edge=q-direction*t;
    float iw=1./sq(uShiver.z);
    float dome=2.*uTouch.w*exp(-dot(edge,edge)*iw)*mask(.1,.5,t);
    f-=dome;
    grad+=2.*edge*(dome*iw);
  }
  return f;
}
vec3 capillary(vec3 p,vec3 N){
  if(vState.w<.5||uShiver.y<.0001)return N;
  vec3 q=normalize(p),b=q-uTouch.xyz;
  float d=max(.000001,length(b));
  float x=(d-uShiver.x),s=x*5.36;
  float derivative=uShiver.y*g(s)*(-10.72*s*cos(38.*x)-38.*sin(38.*x));
  vec3 tangent=(b-q*dot(b,q))/d;
  return normalize(N-derivative*tangent*mask(.99,.83,dot(q,uTouch.xyz)));
}
float firstEntry(vec3 eye,vec3 D,vec3 scale,out vec3 P,out vec3 N){
  vec3 e=eye*scale,r=D*scale,grad;
  float r2=dot(r,r);
  float t0=-dot(e,r)/r2;
  vec3 m=e+t0*r;
  if(dot(m,m)>1.41||t0<.0)return -1.;
  surface(m,grad);
  t0-=.5*dot(r,grad)/r2;
  float m0=surface(e+t0*r,grad);
  if(m0>.0)return -1.;
  float a=t0-sqrt(max(1.e-8,-m0/r2));
  for(int j=0;j<3;j++){
    float f=surface(e+r*a,grad);
    a-=f/min(-.0001,dot(r,grad));
  }
  P=eye+D*a;
  surface(P*scale,grad);
  N=normalize(scale*grad);
  return a;
}
float crossChord(vec3 p,vec3 D,vec3 scale,out vec3 N){
  vec3 start=p*scale,r=D*scale;
  float u=-2.*dot(r,start)/dot(r,r);
  vec3 grad;
  for(int j=0;j<3;j++){
    float val=surface(start+r*u,grad);
    u-=val/max(.0001,dot(grad,r));
  }
  surface(start+r*u,grad);
  N=normalize(scale*grad);
  return max(.0,u);
}
vec3 luminousThreads(vec3 start,vec3 I,float len,float pixel){
  if(uFilaments<.0001||uQuality<.466)return vec3(.0);
  float width=max(.0046,pixel*.691);
  vec3 ribbon=vec3(0.);
  // Each span joins the neighbour at their midpoint. Project the curve
  // into the plane normal to the refracted ray, then refine the closest
  // distance there, avoiding both polygonal turns and bright doubled knots.
  for(int i=1;i<39;i++){
    if(i!=19&&i!=20){
      vec4 a=uThreads[i-1],b=uThreads[i],c=uThreads[i+1];
      vec3 origin=.5*(a.xyz+b.xyz)-start;
      vec3 forward=b.xyz-a.xyz,accel=.5*(c.xyz-2.*b.xyz+a.xyz);
      vec3 offset=origin-dot(origin,I)*I;
      vec3 v=forward-dot(forward,I)*I;
      vec3 k=accel-dot(accel,I)*I;
      vec3 chord=v+k;
      float j=sat(-dot(offset,chord)/max(1.e-9,dot(chord,chord)));
      vec3 coarse=offset+j*chord;
      if(dot(coarse,coarse)>.0041+.1*dot(k,k))continue;
      for(int r=0;r<2;r++){
        vec3 tangent=v+2.*j*k,diff=offset+j*(v+j*k);
        j=sat(j-dot(tangent,diff)/max(.0000001,dot(tangent,tangent)+2.*dot(k,diff)));
      }
      vec3 point=origin+j*(forward+j*accel);
      float along=dot(point,I);
      vec3 e=offset+j*(v+j*k);
      float dist2=dot(e,e);
      float radial=exp(-dist2/(width*width));
      float soft=exp(-dist2/(width*width*11.));
      float isect=mask(-.001,.036,along)*mask(len+.001,len-.02,along);
      float fill=radial+.103*soft;
      float amount=.5*mix(mix(a.w+b.w,2.*b.w,j),mix(2.*b.w,b.w+c.w,j),j)*isect;
      float endpoint=1.-.5*(g(j*22.)+g((1.-j)*22.));
      float natural=mask(.006,.849,length(point)*18.);
      ribbon+=mix(GOLD,IVORY,.497*radial)*fill*amount*endpoint*natural;
    }
  }
  return ribbon*uFilaments*min(1.,.007/width);
}
void main(){
  vec3 D=ray(gl_FragCoord.xy/uScreen);
  float radius=max(.000001,vDew.w);
  vec3 eye=(uEye-vDew.xyz)/radius;
  float eta=1.3366;
  float stretch=vState.x;
  vec3 scale=vec3(sqrt(stretch),1./stretch,sqrt(stretch));
  vec3 P,N;
  float distance0=firstEntry(eye,D,scale,P,N);
  bool connected=false;
  if(vState.w>1.5)connected=joinPole(eye,D,scale,distance0,P,N);
  if(distance0<=.0)discard;
  N=capillary(P,N);
  float z=-dot(uBasis[2],D)*distance0*radius;
  gl_FragDepth=deviceDepth(z);
  bool large=vState.w>.5;
  float px=2.*z*uLens.x/(uScreen.y*radius);
  float mu=sat(dot(-D,N));
  vec3 R=reflect(D,N);
  vec3 I=refract(D,N,1./eta);
  vec3 N1,N2;
  float h;
  if(connected)h=collarChord(P,I,scale,N1);
  else h=crossChord(P,I,scale,N1);
  vec3 Q=P+h*I;
  N1=capillary(Q,N1);
  vec3 outDir=refract(I,-N1,eta);
  float exitAngle=sat(dot(outDir,N1));
  float f0=waterFresnel(mu);
  float f1=waterFresnel(exitAngle);
  float partial=max(.0,log2(max(.0001,px*uGlobeSize*.478)));
  float lod=clamp(partial*.726+.19,.0,3.7);
  vec3 reflection=silica(R,lod+.31,mu);
  vec3 internal=reflect(I,-N1);
  float h1;
  if(connected)h1=collarChord(Q,internal,scale,N2);
  else h1=crossChord(Q,internal,scale,N2);
  vec3 tertiary=vec3(0.);
  if(large&&f1>.832&&!connected){
    vec3 r2=reflect(internal,-N2),N3;
    crossChord(Q+h1*internal,r2,scale,N3);
    vec3 three=refract(r2,-N3,eta);
    if(dot(three,three)>.03)tertiary=.236*incident(three,lod+.91);
  }
  vec3 glass=getGlass(I,N1,internal,N2,h,lod,tertiary,exitAngle,f1);
  vec3 fire=vec3(0.);
  if(large){
    fire=heartAndEcho(P,I,Q,internal,h,h1,f1);
    fire+=luminousThreads(P,I,h,px);
    if(uQuality>.49)glass+=pockets(P,I,uClock);
    glass+=innerGleam(Q,internal,I,N1);
  }else{
    vec3 from=uEmber.xyz-vDew.xyz;
    float intensity=vStrain.w;
    vec3 lamp=normalize(from);
    float alignment=pow(sat(dot(lamp,I)),26.);
    float flare=pow(sat(dot(lamp,R)),41.);
    fire=amber(intensity*(.144+.476*alignment+2.85*flare));
  }
  if(large&&uRemembrance.x>.0001){
    vec2 uv=.5+.481*(transpose(uBasis)*P).xy;
    vec4 apparition=textureLod(tSwimmer,uv,.0);
    float opacity=uRemembrance.x;
    float vignette=mask(1.,.794,length((transpose(uBasis)*P).xy));
    float fog=mask(.084,.586,length(P.xy))*.132;
    float cover=opacity*vignette*apparition.a;
    glass=mix(glass,glass*vec3(.637,.837,1.037)+vec3(.016,.037,.091),opacity);
    glass+=vec3(.044,.157,.196)*opacity*fog;
    glass=glass*(1.-cover)+apparition.rgb*opacity*vignette;
    fire*=1.-.931*cover;
  }
  vec3 glassLight=surfacePolish(glass,fire,reflection,N,D,mu,f0,px);
  color=vec4(clamp(glassLight,vec3(0.),vec3(51.)),1.);
}
