// The first few milliseconds still have a closed optical path above
// the expanding neck. Continue the falling volume-preserving quadric
// along the pole of the measured interface until the pool takes it over.
uniform float uPoleHeight;
float capChord(vec3 start,vec3 direction,vec3 scale,out vec3 N){
  vec3 q=start*scale,r=direction*scale;
  float t=max(0.,-2.*dot(q,r)/dot(r,r));
  N=normalize((q+t*r)*scale);
  return t;
}
vec3 arrival(vec3 E,vec3 D,vec3 pool,float px,float weight){
  vec3 centre=vec3(0.,uPoleHeight-1.04931,0.);
  const float stretch=1.051;
  vec3 scale=vec3(sqrt(stretch),1./stretch,sqrt(stretch));
  vec3 q=(E-centre)*scale,r=D*scale;
  float k=-dot(q,r)/dot(r,r);
  vec3 m=q+k*r;
  float gap=1.-dot(m,m);
  if(gap<=0.)return pool;
  float hit=k-sqrt(gap/dot(r,r));
  vec3 P=E+hit*D;
  vec3 N=normalize((q+hit*r)*scale);
  float mu=sat(dot(-D,N));
  float lod=clamp(.726*log2(max(1.,px*uGlobeSize*.478))+.19,.0,3.7);
  vec3 reflection=silica(reflect(D,N),lod+.31,mu);
  vec3 I=refract(D,N,1./1.3366);
  vec3 N1,N2;
  float h=capChord(P-centre,I,scale,N1);
  vec3 Q=P+h*I;
  vec3 internal=reflect(I,-N1);
  float h1=capChord(Q-centre,internal,scale,N2);
  float exitAngle=sat(dot(refract(I,-N1,1.3366),N1));
  float f1=waterFresnel(exitAngle);
  vec3 glass=getGlass(I,N1,internal,N2,h,lod,vec3(0.),exitAngle,f1);
  vec3 fire=heartAndEcho(P,I,Q,internal,h,h1,f1);
  glass+=innerGleam(Q,internal,I,N1);
  if(uQuality>.49)glass+=pockets(P-centre,I,uClock);
  vec3 bead=surfacePolish(glass,fire,reflection,N,D,mu,waterFresnel(mu),px);
  float path=mask(.0,.064,P.y)*mask(-.023,.117,Q.y);
  return mix(pool,bead,weight*path*mask(.0,.019,gap));
}
