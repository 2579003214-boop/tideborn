in vec4 vCell;
in vec4 vPhase;
in vec2 vFlow;
void main(){
  vec3 D=ray(gl_FragCoord.xy/uScreen);
  vec3 at=vCell.xyz;
  float radius=vCell.w;
  float px=vPhase.y;
  float squash=vPhase.w;
  vec3 axis=normalize(vec3(vFlow.x,1.,vFlow.y));
  float stretch=1./squash-1.;
  vec3 a=(uEye-at)/radius;
  vec3 q=a+axis*stretch*dot(a,axis);
  vec3 d=D+axis*stretch*dot(D,axis);
  float t=-dot(q,d)/dot(d,d);
  vec3 lateral=q+d*t;
  float dist=length(lateral);
  float edge=max(.0001,1./px);
  float alpha=mask(1.+.467*edge,1.-.467*edge,dist);
  if(px<1.21){
    alpha=mix(alpha,min(1.,px*px*2.644)*g((dist*px)*1.517),mask(1.21,.5,px));
  }
  if(alpha<.012)discard;
  float offset=sqrt(max(0.,1.-dist*dist)/dot(d,d));
  vec3 hit=lateral-d*offset;
  vec3 N=normalize(hit+axis*stretch*dot(hit,axis));
  vec3 world=uEye+D*((t-offset)*radius);
  if(world.y>=uSurface)discard;
  vec3 T=refract(D,N,1.332);
  vec3 w=T+axis*stretch*dot(T,axis);
  float chord=max(0.,-2.*dot(w,hit)/max(.00001,dot(w,w)));
  vec3 exitN=hit+w*chord;
  exitN=normalize(exitN+axis*stretch*dot(exitN,axis));
  vec3 c=cavity(world,D,N,exitN,T,chord*radius,px,vPhase.x,at,axis);
  float op=alpha*vPhase.z*mask(.079,.27,px);
  color=vec4(c*op,op);
  gl_FragDepth=deviceDepth(viewZ(world));
}
