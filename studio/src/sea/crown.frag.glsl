in vec3 vLocal;
in vec3 vWorld;
in vec3 vNormal;
in vec4 vLip;
uniform sampler3D tDistance;
uniform sampler2D tSounding;
uniform sampler2D tSoundingBlur;
uniform float uInspection;
uniform float uLanding;
uniform int uMaxPath;
uniform int uBounces;
uniform int uTetra;

// Trace through the same liquid that drives the primary geometry. A crest
// has two surfaces. Never assume that a refracted ray went into deep water.
float distanceToSheet(vec3 p){
  vec2 q=unfold(p);
  vec2 t=(q-vec2(0.,uSection.y))/vec2(uSection.x,uSection.z-uSection.y);
  vec2 dim=logicalSize(tDistance).xy;
  vec2 uv=(t*(dim-1.)+.5)/dim;
  return (volumeValue(tDistance,vec3(uv,uImpact.y))*255.-128.)*uSection.w/127.;
}
vec3 channelNormal(vec3 p){
  vec3 n=vec3(0.);
  // Tetrahedral derivatives. Share the distance expression at every tap.
  for(int i=0;i<uTetra;i++){
    vec2 xy=vec2(i&1,(i>>1)&1)*2.-1.;
    vec3 e=vec3(xy,xy.x*xy.y)*.0267;
    n+=e*distanceToSheet(p+e);
  }
  return normalize(n+vec3(0.,.00000003,0.));
}
float crossing(vec3 p,vec3 I,float sign1,int budget,out vec3 N){
  float distance=.0147;
  float a=.0,d=.012;
  N=UP;
  int limit=min(budget,uMaxPath);
  for(int i=0;i<limit;i++){
    vec3 b=p+distance*I;
    if(b.y<uSection.y||b.y>uSection.z||dot(b.xz,b.xz)>sq(uSection.x))break;
    float f=sign1*distanceToSheet(b);
    if(f<.0007){
      float near=mix(a,distance,sat(d/max(.00001,d-f)));
      N=channelNormal(p+I*near);
      return near;
    }
    a=distance;
    d=f;
    distance+=max(.008,f*.766);
  }
  return 44.;
}
vec3 current(vec3 p,vec3 n,float radius){
  float t=uImpact.x;
  float a=atan(p.z+.00001,p.x);
  float ripple=mask(.075,.236,t)*mask(7.736,5.478,radius);
  vec3 k=vec3(.731,.957,-.57);
  vec2 angle=vec2(radius,p.y);
  float front=radius-uLamella.x;
  vec3 vel=p*vec3(.146,.164,.131)-t*vec3(.053,.129,-.019);
  vec3 lobe=textureLod(uCloudNoise,vel-.161*n,1.51).xyz;
  float s=.0023*sin(radius*18.1+sin(6.*a)-t*9.54);
  float wave=.059*mask(.171,1.04,t)*mask(-.4,.81,front)*g((front-.927)*.731);
  vec3 radial=vec3(p.x,.0,p.z)/max(.01,radius);
  float ring=wave*(sin(16.37*front+1.16*t+.547*sin(5.*a))+.353*sin(28.114*front+t*3.72+.713*cos(7.*a)));
  float band=mask(-.42,.52,p.y)*uLamella.z;
  vec3 swirl=(lobe-.43)*(.079+.094*band);
  vec3 turn=cross(radial,UP);
  swirl+=turn*band*.053*sin(47.*a+3.72*p.y+.71*t);
  float deviation=ripple*uLamella.w*mask(.03,.904,radius);
  return normalize(n+deviation*(swirl+radial*(ring+s)));
}
vec3 deepGlass(vec3 p,vec3 I,float len,float nl){
  float path=min(len,13.);
  float sideways=.14+.86*p5(1.-sat(abs(I.y)));
  vec3 base=mix(vec3(.00043,.003,.009),vec3(.005,.036,.061),sideways);
  float depthScale=.267+.574*exp(-max(.0,-p.y)*.628);
  float fan=sq(sat(dot(-I,normalize(uSun+vec3(.0,1.132,.0)))));
  vec3 q=p+.817*I;
  float wavelet=.459*sin(2.648*q.z-.473*q.x-uImpact.x*1.36);
  float line=sin(q.x*5.41+q.z*3.72+1.296*wavelet+.633*uImpact.x);
  float fold=.73+.24*wavelet+.717*g(4.87*(line+.382));
  vec3 scatter=vec3(.002,.011,.018)*(.13+1.29*max(.0,nl)+.49*fan)*fold;
  return (base*depthScale+scatter)*(1.-exp(-path*.551));
}
vec3 trapped(vec3 p,vec3 X,vec3 normal,float lod){
  vec3 r=normalize(X+.357*normal);
  vec3 env=incident(r,lod+.771);
  float align=pow(sat(dot(r,uSun)),17.);
  float warm=pow(sat(dot(r,normalize(uHeart.xyz-p))),24.);
  float angle=sat(dot(X,-normal));
  float grazes=g((angle-.539)*13.176);
  float edge=g((angle-.217)*7.54);
  vec3 c=env*(.184+.367*grazes+.147*edge);
  c+=mix(ICE,IVORY,.43)*(.023*edge+.027*grazes+.312*align);
  c+=GOLD*uGlass.x*(.059*warm+.032*edge);
  return c+deepGlass(p,X,3.13,dot(normal,uSun));
}
vec3 reflectedSheet(vec3 start,vec3 rayDir,float air,vec3 n,vec3 sky,float lod){
  vec3 p=start+air*rayDir;
  vec3 ref=reflect(rayDir,n);
  vec3 it=refract(rayDir,n,1./1.3366);
  float mu=sat(dot(n,-rayDir));
  float f=waterFresnel(mu);
  vec3 c=incident(ref,lod+.75);
  vec3 light=heartLight(p,it,8.,.92);
  vec3 second=incident(mix(it,rayDir,.8),lod+1.);
  vec3 world=deepGlass(p,it,8.,dot(n,uSun));
  vec3 a=mix(world,second,.75*mask(.03,.811,p.y));
  if(uHush.x<.5&&uImpact.x<.263&&p.y>.017&&uQuality>.52){
    // Mirror of the arriving ellipsoid at the instant of contact. Once
    // its silhouette has collapsed, the full sheet takes over.
    vec3 scale=vec3(1.04499,1./1.092,1.04499);
    vec3 centre=vec3(.0,1.088-6.873*(uImpact.x-.05594),.0);
    vec3 q=(p-centre)*scale;
    vec3 w=it*scale;
    float len=max(.0,-2.*dot(w,q)/dot(w,w));
    vec3 n2=normalize((q+len*w)*scale);
    vec3 outDir=refract(it,-n2,1.3366);
    vec3 exact=incident(dot(outDir,outDir)>.001?outDir:reflect(it,n2),lod+.67);
    a=mix(a,exact*exp(-vec3(.216,.076,.029)*len),mask(.263,.116,uImpact.x));
  }
  vec3 wet=mix(a+light,c,f)+reflectionGlints(n,rayDir,.64)*.352;
  wet+=GOLD*uGlass.x*.036*mask(.164,1.24,p.y);
  float radius=length(p.xz);
  float shape=mask(7.2,5.1,radius);
  return mix(sky,wet,shape*mask(29.,10.,air));
}
vec3 internalColour(vec3 P,vec3 I,vec3 N,out float h,out vec3 N1,float lod){
  // Keep all orders of internal reflection in one bounded loop. Energy
  // carried by the ray is reduced at every partial transmission.
  vec3 weight=vec3(1.);
  vec3 c=vec3(.0);
  vec3 p=P,X=I,normal=N;
  h=44.;N1=UP;
  for(int k=0;k<uBounces;k++){
    vec3 ny;
    float a=float(k);
    int steps=k==0?(uQuality>.772?50:31):k==1?(uQuality>.914?34:22):21;
    float travel=crossing(p-(.004+.001*a)*normal,X,-1.,steps,ny);
    if(dot(X,ny)<.0)ny=-ny;
    if(k==0){h=travel;N1=ny;}
    vec3 light=heartLight(p,X,travel,1.-.134*a);
    c+=weight*light;
    if(travel>28.){
      if(k==0)c+=deepGlass(p,X,travel,dot(normal,uSun));
      else c+=weight*trapped(p,X,normal,lod);
      break;
    }
    vec3 tint=exp(-vec3(.204,.057,.028)*travel*uGlass.z);
    if(k==0){
      c+=weight*vec3(.003,.059,.097)*(1.-tint)*uRefraction.x;
      weight*=uGlass.y*uRefraction.x;
    }
    weight*=tint;
    p+=X*travel;
    vec3 outDir=refract(X,-ny,1.3366);
    float f=waterFresnel(dot(outDir,ny));
    if(f<.999){
      vec3 pass;
      if(k==0){
        pass=spectralSky(X,-ny,1.3366,lod);
        pass*=.81+.19*mask(-.11,.038,outDir.y);
        pass+=GOLD*uGlass.x*.026*pow(sat(dot(outDir,normalize(uHeart.xyz-p))),33.);
      }else pass=incident(outDir,lod+a*.433);
      c+=weight*pass*(1.-f);
    }
    weight*=f;
    X=reflect(X,ny);
    normal=ny;
    bool stop=k+1>=uBounces || f<(k==0?.042:.218);
    vec3 remainder=trapped(p,X,ny,lod);
    c+=weight*remainder*(stop?1.:.203);
    if(stop)break;
  }
  return c;
}
// A pulse rides up the sheet, then breaks into discrete caustics at its rim.
vec3 sparksInBrine(vec3 p,vec3 N,vec3 D,float h,float px){
  float t=uImpact.x;
  float power=band(.193,.617,1.648,2.297,t);
  if(power<.0001)return vec3(0.);
  float a=atan(p.z,p.x);
  vec2 rel=vLip.xy-uLamella.xy;
  float radius=length(rel);
  float ring=g(radius*3.758);
  float q=sin(4.*a-2.31*t+1.133*vLip.y)+.62*cos(7.*a+3.17*t+.814*vLip.y);
  float arc=1.367+1.319*sin(2.*a-.617*t+.388)+.471*q;
  float tr=dot(N,-D);
  float focus=g((tr-.71)*5.)+.533*g((tr-.363)*11.27);
  float line=g((radius-.108-.026*q)*44.);
  float wave=g((vLip.y-(t-.202)*3.611+.115*q)*6.421);
  float flake=mask(.308,.021,h);
  float s=mask(.001,.27,p.y);
  float caustic=(.026+.24*line+.106*focus*ring)*(.163+vLip.z*3.41);
  caustic+=.161*wave*(.32+flake);
  float window=mask(1.53,2.537,arc)*(.23+.77*sat(.81+.47*q));
  vec2 uv=vec2(a*(216./TAU),vLip.y*7.97-.841*t);
  vec2 id=floor(uv);
  id.x=mod(id.x,216.);
  vec2 salt=hash22(id);
  vec2 delta=fract(uv)-.19-.617*salt;
  float gate=mask(.0,.291,.138+.47*cos(salt.x*31.416+7.1*t+2.41*id.y));
  float dots=g2(delta/max(vec2(.107),px*vec2(8.,7.)))*gate;
  float glitter=ring*(.13+.97*focus)*(1.016+vLip.z*2.07)*dots;
  float intensity=power*s*((.023+window)*caustic+(.383+window*2.331)*glitter);
  return amber(intensity*1.731);
}
// Near immersion the crown is a curved window onto the bubble torus.
// Project the transmitted ray into the underwater camera. Its pupil
// becomes the viewing pupil as the lens crosses the liquid boundary.
vec3 enterWater(vec3 I,float nv,float stage,out float alpha){
  vec2 uv=gl_FragCoord.xy/uScreen;
  vec2 aspect=vec2(uLens.y,1.);
  vec3 projected=I*uBasis;
  vec2 through=.5+.5*(projected.xy/max(.16,-projected.z)-uBend)/(uLens.x*aspect);
  float submerged=mask(.453,.922,stage);
  float central=mask(.08,.91,nv);
  float wet=mask(.0,.203,stage)*mask(.067,.782,stage+.187*central);
  float trans=wet*mix(.137,.981,central);
  alpha=mix(trans,1.,submerged);
  float bend=(1.-submerged)*(.711-.367*wet);
  vec2 screen=mix(uv,through,bend);
  // Compensate for the different angular field of the virtual pupil
  // while the tip still encloses the view. Magnification tends to one.
  screen=.5+(screen-.5)*(1.+.344*(1.-submerged));
  float edge=max(abs(screen.x-.5),abs(screen.y-.5));
  float blur=(1.-submerged)*(.547+2.8*(1.-central));
  vec3 a=textureLod(tSounding,screen,blur).rgb;
  vec4 b=textureLod(tSoundingBlur,screen,0.);
  vec3 c=mix(a,b.rgb,b.a);
  float rim=mask(.531,.849,edge)*(1.-submerged);
  c=mix(c,vec3(.002,.018,.037),rim);
  vec2 ds=.0096*(through-uv)*bend;
  float dispersion=.46*(1.-submerged);
  c.r=mix(c.r,textureLod(tSounding,screen+ds,blur).r,dispersion);
  c.b=mix(c.b,textureLod(tSounding,screen-ds,blur).b,dispersion);
  float halo=g((nv-.348)*15.)*(.383+.617*central);
  c+=mix(ICE,GOLD,.378)*halo*.13*(1.-submerged);
  return c;
}
void main(){
  vec3 P=vLocal;
  // A virtual eye under the plane sees only the free-standing cap.
  // Do not write the continuation of the ocean into its own mirror.
  if(uMirroring>.5&&P.y<.0015)discard;
  vec3 E=(uEye-uChalice.xyz)/uChalice.w;
  vec3 D=normalize(P-E);
  float rho=length(P.xz),time=uImpact.x;
  float boundary=mask(uSection.x-.21,uSection.x-2.21,rho);
  vec3 normal0=normalize(vNormal);
  if(dot(normal0,D)>.0)normal0=-normal0;
  float z=viewZ(vWorld);
  float px=max(.0001,2.*z*uLens.x/(uScreen.y*uChalice.w));
  float lod=clamp(.347+.712*log2(max(.91,px*uGlobeSize*.378)),.0,3.6);
  vec3 N=current(P,normal0,rho);
  float nv=dot(N,-D);
  if(nv<.002)N=normalize(N-(.006-nv)*D);
  nv=sat(-dot(D,N));
  float F=waterFresnel(nv);
  vec3 R=reflect(D,N);
  vec3 I=refract(D,N,1./1.3366);
  float entry=0.;
  vec3 water=vec3(0.);
  if(uHush.w>0.&&P.y>2.5){
    water=enterWater(I,nv,uHush.w,entry);
    entry*=mask(2.5,3.876,P.y);
    if(entry>.99997){color=vec4(water,1.);return;}
  }
  vec3 reflection=silica(R,lod+.16,nv);
  float facing=-dot(normalize(P.xz+vec2(.0001)),R.xz);
  bool mirror=(facing>.026&&rho>uLamella.x-.332&&R.y<.878)||R.y<-.037;
  float bounce=.0;
  if(mirror&&uImpact.w>.01&&uQuality>.47){
    vec3 N1;
    float a=crossing(P+.016*normal0,R,1.,uQuality>.898?39:26,N1);
    if(a<30.){
      bounce=mask(.012,.119,P.y+a*R.y);
      reflection=mix(reflection,reflectedSheet(P,R,a,N1,reflection,lod),uImpact.w);
    }
  }
  vec3 N1;
  float h;
  vec3 liquid=internalColour(P,I,N,h,N1,lod);
  if(uInspection>.5){
    vec3 p=.0001*P;
    if(uInspection<1.5){
      float error=distanceToSheet(P);
      p=vec3(max(.0,error)*31.,.7*mask(.016,.0,abs(error)),max(.0,-error)*31.);
    }else if(uInspection<2.5){
      p=h>31.?vec3(.043):h<.016?vec3(1.,0.,.041):vec3(.0,.072+.128*h,1./(1.+3.*h));
    }else if(uInspection<3.5)p=h>31.?vec3(0.):dot(I,N1)>.74?N1*.37+.43:vec3(.81,.064,.0);
    else if(uInspection<4.5)p=N*.39+.44;
    else if(uInspection<5.5)p=reflection;
    else if(uInspection<6.5)p=liquid;
    color=vec4(p,1.);
    return;
  }
  vec3 toFire=uHeart.xyz-P;
  float distanceLight=length(toFire);
  vec3 L=toFire/max(.00001,distanceLight);
  float trans=pow(sat(dot(I,L)),47.);
  float reflected=pow(sat(dot(R,L)),131.);
  float veil=pow(sat(dot(R,L)),16.);
  float slope=sat(.5+.5*dot(-N,L));
  float light=.081+.176*slope+2.22*trans+.391*veil+2.73*reflected;
  float fuel=uGlass.x*uRefraction.z/(1.+.844*distanceLight*distanceLight);
  liquid+=amber(light*fuel*.78);
  reflection+=GOLD*fuel*(1.56*reflected+.832*veil);
  float lift=mask(.012,.432,P.y);
  vec3 c=mix(liquid,reflection,F+(.068+.027*g((nv-.443)*8.))*lift*(1.-F));
  float ridge=mask(.0,.113,P.y)*mask(-.3,.767,P.y/uLamella.y);
  float tangent=g((nv-.096)*13.)+.481*g((nv-.242)*21.2);
  vec3 cool=vec3(.156,.631,.92);
  float s=dot(N,normalize(vec3(.317,.926,-.341)));
  float glisten=mask(.0,.764,s)*mask(.183,-.12,N.x);
  float caustic=mask(.306,.004,h)*mask(.018,.106,h);
  float thin=mask(.746,.065,h);
  float filament=caustic*(.17+.861*g((nv-.61)*16.3))*(.26+.76*sat(.53-.47*N.x));
  c+=uRefraction.y*(.483*reflection+.313*cool+GOLD*.042*uGlass.x)*(tangent*.71+filament)*(.157+.84*ridge);
  float wet=mask(.091,.363,time);
  c+=uRefraction.y*reflectionGlints(N,D,clamp(.023/px,.179,1.))*(.036+.812*ridge+.303*thin);
  c+=uRefraction.w*ridge*(.017+.122*thin+.112*sat(vLip.z))*mix(ICE,IVORY,glisten);
  float amberLine=g((vLip.y-uLamella.y)*8.)*uLamella.z;
  c+=GOLD*uGlass.x*uRefraction.z*(.012+.037*sat(vLip.z*2.7))*amberLine;
  vec3 L0=normalize(vec3(-.617,.27,-.853));
  vec3 L1=normalize(vec3(.413,.78,-.83));
  float sunstrip=exp(-abs(R.y-.481-.187*R.x)*71.)*mask(.023,-.712,R.z);
  float softbox=exp(-abs(R.y-.294+.513*R.x)*33.)*mask(.083,.81,R.z);
  float back=mask(.18,-.837,R.z)*g((R.x+.297)*2.05);
  float spec=glint(N,D,L0,4961.)*8.17+glint(N,D,L1,1463.)*1.88;
  float stroke=exp(-abs(s-.13)*37.)*mask(.0,.817,abs(N.y));
  float prism=exp(-abs(dot(I,N1)-.667)*67.)*mask(6.,.68,h);
  float bright=wet*lift*(.216*stroke+.911*spec+.842*sunstrip+.179*softbox+.427*prism);
  c+=uRefraction.y*(mix(vec3(.29,.73,.936),IVORY,.276+.68*back)*bright);
  c+=uRefraction.y*ridge*ICE*(.013+.082*back)*g((nv-.61)*1.537);
  c+=sparksInBrine(P,N,D,h,px);
  float affected=max(bounce,max(mask(.022,.167,abs(P.y)),mask(1.387,.093,rho)));
  float reach=min(1.,.353+uLamella.x*.139+time*.319);
  boundary*=max(affected,mask(.163,.462,time)*mask(9.59*reach,7.16*reach,rho));
  if(uHush.x>.5){
    float energy=mask(.023,.326,abs(P.y)+.167*(1.-N.y));
    float angle=pow(sat(dot(R,uSun)),8.);
    float transmission=1.-F;
    float shade=mask(.02,.78,-D.y);
    vec3 zenith=vec3(.036,.096,.183)+vec3(.052,.026,.017)*angle;
    c+=zenith*transmission*(.47+.53*shade)*mask(2.133,.248,P.y);
    float rim=pow(1.-sat(N.y),1.61)*mask(.236,.463,time);
    c+=uKey*.081*rim*mask(.5,-.32,dot(N,uSun));
    float inner=exp(-.821*rho)*uHush.z;
    c+=mix(GOLD,IVORY,.568)*inner*(.138+.739*rim);
    float phase=abs(rho-.586-.965*(time-.31));
    float edge=mask(.184,.494,time)*mask(4.61,1.125,time);
    c+=uKey*(.107+.229*rim)*g(phase*5.7)*edge;
    // Use a continuous advancing front. In particular, passing through
    // the zero crossings of the wave must not expose the lower plane.
    float wetEdge=1.04+1.256*time+.198*mask(.243,.767,time);
    float margin=.216+1.491*mask(.226,2.174,time);
    float pool=mask(wetEdge+margin,wetEdge-.37*margin,rho);
    float join=mask(9.535,7.169,rho);
    // The crane leaves the low sky behind. Lose its reflected copper
    // continuously as the eye climbs past the reflected horizon.
    float zen=mask(4.29,8.314,time+.22*rho);
    vec3 dark=vec3(.0036,.0158,.036);
    float shoulder=mask(.001,.154,abs(P.y)+.01*energy);
    float bulb=pow(sat(dot(R,normalize(vec3(.256,.891,.167)))),23.);
    float stroke=mask(.006,.32,length(N.xz));
    dark+=vec3(.016,.083,.138)*stroke*(.26+.74*shoulder);
    dark+=vec3(.072,.061,.042)*bulb*shoulder*stroke;
    c=mix(c,dark,.947*zen);
    boundary=max(max(energy,bounce),pool)*join*uHush.y;
    if(uLanding>0.){
      if(time<.415&&P.y>.002)c=arrival(E,D,c,px,mask(.415,.174,time));
      // The refracted sun is still reaching the base as the neck runs
      // outwards. Let the angle of the lip pick up the warm caustic.
      float axis=dot(P.xz/max(.0001,rho),-uSun.xz);
      float lateral=dot(P.xz,vec2(uSun.z,-uSun.x));
      float trough=band(.261,.494,.861,1.174,time)*mask(.013,.098,P.y)
         *mask(.427,.193,P.y)*mask(.527,.938,rho);
      float angle=abs(dot(N,-D));
      float pendant=g((angle-.741-.106*axis)*6.453);
      float ray=g((lateral+.081*axis+.119)*1.47);
      float rimSun=g((R.y-.253-.102*lateral)*15.67);
      float core=g((rho-.35-1.57*time)*6.36)*(.33+.67*ray);
      vec3 copper=mix(vec3(.87,.314,.097),IVORY,.44+.37*ray);
      float light=.031+.129*ray+.137*core+.138*rimSun+.062*pendant;
      c+=copper*trough*light*(.327+.673*mask(-.65,.426,axis));
      if(uMirroring>.5){
        float sheetEdge=mask(.216,.617,time);
        float height=mask(.0015,.0063+.142*sheetEdge,P.y);
        boundary=height*mask(.019,.642,uLanding);
      }else{
        float cap=mask(.0013,.012,P.y+.016*mask(.002,.064,1.-N.y));
        float sheet=mask(.004,.087,abs(P.y)+.042*length(N.xz));
        float wetCap=mix(cap,sheet,mask(.342,.618,time));
        float reach=max(1.107,.433+2.126*time);
        wetCap*=mask(reach+.663,reach+.019,rho);
        boundary=mix(boundary,wetCap,uLanding);
      }
    }
  }
  c=mix(c,water,entry);
  color=vec4(clamp(c,vec3(0.),vec3(49.)),boundary);
}
