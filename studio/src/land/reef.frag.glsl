in vec3 vWorld;
in vec3 vNormal;
in vec2 vSurface;
uniform vec4 uReef;
uniform float uSand;
vec3 slope(vec3 p,vec3 n,float h) {
  vec3 x=dFdx(p),y=dFdy(p);
  vec3 du=cross(y,n),dv=cross(n,x);
  float det=dot(x,du);
  vec3 grad=(du*dFdx(h)+dv*dFdy(h))*sign(det);
  return normalize(n*max(.0000001,abs(det))-grad);
}
vec2 streaks(vec2 q){
  vec2 cell=floor(q);
  vec2 f=fract(q)-.5;
  vec2 rnd=random4(cell).rg;
  vec2 d=f-.67*(rnd-.5);
  float shell=g(dot(d,d)*(21.-14.*rnd.x));
  return vec2(shell*mask(.342,.57,rnd.y),shell);
}
void main(){
  vec3 p=vWorld;
  vec3 N=normalize(vNormal);
  vec3 V=normalize(uEye-p);
  float dist=length(uEye-p);
  float scale=length(fwidth(p));
  float sharp=mask(.061,.009,scale);
  vec3 base=vec3(.02,.039,.082);
  vec3 ore=vec3(.116,.174,.199);
  float exposure=.5+vSurface.y*.5;
  float warmth=0.,mineral=0.,carpet=0.,relief=0.;
  float opacity=vSurface.x;
  if(uSand>.5){
    vec2 q=rot2*p.xz;
    float a=fractal(q*.421),b=fractal(q*3.7);
    float shift=a*2.42+n2(q*vec2(1.169,.512))*.458;
    float wv=sin(29.*q.x+3.12*shift+1.56*sin(q.y*2.71)+2.817*a);
    float riffle=.5+.5*wv;
    float fine=n3(p*46.);
    float bed=mask(.37,.77,a+.163*sin(p.z*.847+1.8*shift))*.76+.214;
    vec2 shells=streaks(q*13.);
    float line=sharp*shells.y;
    carpet=mask(.73,.34,a+.216*b);
    relief=.019*riffle*bed+.052*b+.011*fine*sharp+.011*line;
    base=mix(vec3(.037,.086,.094),vec3(.387,.336,.22),bed);
    base*=.53+.36*b+.161*riffle+.23*fine;
    base=mix(base,vec3(.052,.067,.076),line*.784);
    exposure=.861+.174*shift;
    mineral=pow(fine,11.)*sharp;
  }else{
    vec3 coord=p*vec3(.762,1.166,.788);
    float field=fractal3(coord*.63);
    float grit=fractal3(coord*5.247+field*.792);
    float stratum=sin(13. *p.y+6.76*field+2.3*sin(p.x*.819+p.z*.451)+grit*2.721);
    float edge=p4(sat(.48+.59*stratum));
    float rough=n3(p*31.);
    float tide=mask(.236,.774,N.y+field*.623-.278);
    carpet=mask(.46,.71,field*.581+.47*grit+.134*tide);
    float glaze=mask(.419,.73,grit*.617+.335*field+.237*vSurface.y);
    float spoil=.117+glaze*.815;
    vec3 basalt=mix(base,ore,spoil)*(.681+.123*grit+.144*edge);
    vec3 garden=mix(vec3(.029,.126,.124),vec3(.164,.222,.175),field);
    base=mix(basalt,garden,.841*carpet);
    base=mix(base,vec3(.24,.257,.241),tide*(.216+.17*field));
    base*=.629+.417*rough+.171*grit;
    relief=.219*grit+.065*edge*(.321+.679*sharp)+.016*rough;
    mineral=mask(.706,.937,rough)*glaze;
    warmth=carpet*tide*pow(grit,2.1);
  }
  N=slope(p,N,relief*(.76+.181*sharp));
  float facing=sat(dot(N,V));
  float shadow=penumbra(p,N);
  float local=.069+.931*shadow;
  float diffuse=sat(dot(uSun,N));
  float caustic=netLight(p);
  float strength=skyTransmission((uSurface-p.y)*.84);
  float up=.448+.51*N.y;
  float occlusion=.157+.843*opacity;
  float gloss=specGGX(N,V,uSun,.461-.18*mineral);
  vec3 sky=uAmbient*(.437+up)*occlusion;
  vec3 direct=uKey*(.063+.938*diffuse)*local*strength*(.119+caustic*1.611);
  vec3 c=base*(.716+.265*exposure)*(sky+direct);
  vec3 scatter=sunScatter(p);
  c+=scatter*base*(.112+1.862*sat(dot(N,normalize(uEmber.xyz-p))));
  c+=.141*(.254+mineral)*gloss*direct;
  c+=.087*pow(1.-facing,3.17)*uVeil*occlusion*(.11+.791*up)*exposure;
  c+=.036*warmth*vec3(.461,.34,.231)*uReef.x;
  float shade=1.;
  if(uRift.z>.001)shade=mix(1.,.466+.397*min(2.14,crevasse(p)),sat(uRift.z));
  c*=uReef.z*(.231+.769*occlusion)*shade;
  vec3 water=fogTransmittance(dist);
  float depth=mask(-7.,3.,p.y);
  float bottom=mix(.214+.413*depth,.718+.364*depth,mask(15.,59.,dist));
  vec3 fog=underSky(-V)*(.427+.539*depth)+uHorizon*.173*depth;
  color=vec4(max(vec3(0),c*water+fog*(1.-water)*bottom*uReef.w),1.);
}
