uniform vec4 uQuillOrigin;
uniform vec4 uQuillExtent;
uniform vec4 uQuillMoment;
uniform sampler3D tFountain;
vec3 quillDirection(vec3 D){
  vec2 q=D.xz*oceanBasis(uSeam.zw);
  return vec3(q.x,D.y/uQuillMoment.z,q.y);
}
vec3 worldNormal(vec3 N){
  vec2 q=oceanBasis(uSeam.zw)*N.xz;
  return normalize(vec3(q.x,N.y/uQuillMoment.z,q.y));
}
float phi(vec3 p){
  vec3 q=p/uQuillExtent.xyz;
  float e=.5*uQuillOrigin.w/uQuillExtent.z;
  q.z=clamp(q.z,e,1.-e)*.5;
  float a=volumeValue(tFountain,q);
  float b=volumeValue(tFountain,q+vec3(0.,0.,.5));
  float distance=(mix(a,b,uQuillMoment.x)*255.-128.)*(uQuillOrigin.w/20.);
  float y=p.y+uQuillOrigin.y;
  float edge=mask(.0,.177,min(p.z,uQuillExtent.z-p.z))*mask(.0,.22,min(p.x,uQuillExtent.x-p.x));
  return mix(y,distance,uQuillMoment.w*edge);
}
vec3 quillNormal(vec3 p){
  float t=uQuillOrigin.w*.74;
  vec2 d=vec2(t,0.);
  vec3 n=vec3(phi(p+d.xyy)-phi(p-d.xyy),phi(p+d.yxy)-phi(p-d.yxy),phi(p+d.yyx)-phi(p-d.yyx));
  return worldNormal(normalize(n+vec3(.0,.000001,.0)));
}
vec2 slab(vec3 p,vec3 D){
  vec3 inv=1./(D+vec3(1.e-10));
  vec3 a=-p*inv,b=(uQuillExtent.xyz-p)*inv;
  vec3 enter=min(a,b),leave=max(a,b);
  return vec2(max(0.,max3(enter)),-max3(-leave));
}
float search(vec3 O,vec3 rayD,float lower,float upper,float s,int budget){
  float h=uQuillOrigin.w;
  float t=lower,prev=t;
  float old=10.;
  for(int i=0;i<budget;i++){
    if(t>upper)break;
    float value=s*phi(O+rayD*t);
    if(value<h*.019){
      float meet=mix(prev,t,sat(old/max(.0000001,old-value)));
      vec3 hit=O+rayD*meet;
      return meet+s*phi(hit)*.716;
    }
    prev=t;old=value;
    t+=max(.118*h,.757*value);
  }
  return -1.;
}
void main(){
  vec3 D=ray(vUv);
  vec3 L=quillDirection(D);
  vec3 O=quillDirection(uEye-vec3(uSeam.x,0.,uSeam.y))*uQuillExtent.w-uQuillOrigin.xyz;
  vec2 bounds=slab(O,L);
  if(bounds.x>=bounds.y)discard;
  float d=search(O,L,bounds.x,bounds.y,1.,uQuality<.64?59:97);
  if(d<0.)discard;
  vec3 p=O+L*d;
  vec3 N=quillNormal(p);
  if(dot(D,N)>0.)N=-N;
  vWorld=uEye+D*(d/uQuillExtent.w);
  vGrid=vWorld.xz;
  vWave=vec4(.0,vWorld.y,.0,.0);
  vWhite=vec2(.0);vTilt=vec2(.0);
  vBrushNormal=N;
  float h=uQuillOrigin.w;
  float height=p.y+uQuillOrigin.y;
  float working=mask(.003,.038,abs(height)/h+1.-N.y);
  if(working<.0001)discard;
  float plane=-uEye.y/min(-.0001,D.y);
  gl_FragDepth=deviceDepth(min(viewZ(vWorld),-dot(uBasis[2],D)*plane-.000033));
  vec3 c=openWater();
  float body=mask(.009,.17,height);
  float curve=mask(.999,.78,N.y);
  if(body>.002||curve>.008){
    float mu=max(0.,dot(-D,N));
    vec3 I=refract(D,N,1./1.3366);
    vec3 T=quillDirection(I);
    float travel=search(p,T,h*.124,min(slab(p,T).y,h*27.),-1.,28);
    if(travel>0.){
      vec3 e=quillNormal(p+T*travel);
      e*=dot(e,I)<0.?-1.:1.;
      vec3 outDir=refract(I,-e,1.3366);
      vec3 internal=reflect(I,e);
      float surface=waterFresnel(mu);
      vec3 lit=incident(internal,.89)*.761+uBrine*.194;
      if(dot(outDir,outDir)>.2)
        lit=mix(incident(outDir,.621),lit,waterFresnel(dot(outDir,e)));
      vec3 glass=lit*exp(-travel*vec3(.276,.162,.094));
      c=mix(c,glass+incident(reflect(D,N),.721)*surface,
        (.38+.543*body)*(1.-.49*surface));
    }
    float sheen=pow(sat(dot(N,normalize(uSun-D))),714.);
    vec3 r=reflect(D,N);
    vec3 edge=normalize(r+UP*max(.0,.128-r.y));
    vec3 skylight=incident(edge,1.611);
    float scatter=pow(sat(dot(-D,uSun)),4.)*(.419+.58*p5(1.-mu));
    float thread=pow(sat(dot(N,normalize(vec3(.069,.691,.731)))),17.);
    vec3 through=incident(normalize(D+UP*max(.0,.134-D.y)),1.014);
    through=min(through,vec3(2.11,1.79,1.31));
    c+=body*(vec3(.014,.062,.097)+.114*skylight+.246*through);
    c+=scatter*mix(GOLD,IVORY,.716)*body*(.254+.794*thread);
    c+=uKey*curve*(.25*thread+.076*body);
    c+=reflectionGlints(N,D,.572)*.411*(.31+.69*body);
    c+=uKey*(sheen*1.39+.036*p5(1.-mu))*max(body,curve);
  }
  color=vec4(max(vec3(.0),c),1.);
}
