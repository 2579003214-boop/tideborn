in vec3 vBind;
in vec3 vPos;
in vec3 vNorm;
in vec3 vRestN;
in vec2 vUv;
in vec4 vInfo;
uniform float uAwake;
uniform float uFront;
uniform float uGold;
uniform float uShatter;
uniform float uFever;
uniform float uIrisOpen;
uniform float uPattern;
uniform float uWet;
uniform sampler2D tUpper;
uniform float uFlame;

struct Pigment {
  vec3 dye;
  float roughness;
  float relief;
  float mineral;
  float fleck;
  float gleam;
  float pearl;
};

float spray(vec3 q,float radius,float chance){
  vec3 cell=floor(q);
  vec3 r=hash33(cell+19.33);
  vec3 d=fract(q)-(.26+.48*r);
  float size=radius*(.43+.57*r.x);
  float s=dot(d,d);
  float blur=max(.003,.32*length(fwidth(q)));
  float a=mask(size+blur,max(.0,size-blur),sqrt(s))*(.36+.68*exp(-2.77*s/(size*size+blur*blur)));
  return a*step(1.-chance,r.y)*mask(.88,.17,blur)*(.7+r.z);
}
float lines(float x,float width){
  float d=abs(fract(x)-.5);
  float w=.58*fwidth(x)+.0008;
  return mask(width+w,width-w,d)*mask(.86,.32,w);
}
float crackle(vec3 p,float ridges){
  vec3 id=floor(p), f=fract(p);
  float a=4.,b=4.;
  for(int i=0;i<8;i++) {
    vec3 n=step(vec3(.5),f)*2.-1.;
    vec3 o=vec3(i&1,(i>>1)&1,(i>>2)&1)*n;
    vec3 q=o+.285+.43*hash33(id+o)-f;
    float r=dot(q,q);
    if(r<a){b=a;a=r;}else b=min(b,r);
  }
  return mask(ridges,.0,sqrt(b)-sqrt(a));
}

float bumpMask(float u){return band(.021,.15,.85,.988,u);}
Pigment pigment(vec3 p,vec3 restN,vec2 uv,vec4 rig) {
  Pigment b;
  float u=uv.x;
  float v=min(uv.y,1.-uv.y);
  float part=rig.y;
  float side=step(.5,uv.y);
  bool eyelid=abs(part-5.)<.1;
  if(eyelid){
    u=(6.08-p.x)/16.;
    v=rig.z;
    side=step(.0,-p.z);
    rig.z=rig.w;
    rig.w=rig.x;
  }
  float plane=p.y;
  vec3 drift=p*vec3(.93,1.31,1.19);
  float broken=fractal3(drift*2.81+9.8);
  float light=fractal3(drift*.84+.65*broken);
  float tiny=n3(drift*54.75+5.);
  float flake=n3(drift*14.4+1.24*tiny);
  float gravel=n3(drift*138.3);
  float jell=fractal3(p*vec3(1.39,9.27,4.58)+light*4.);
  float cream=mask(.179,.651,broken*.31+light*.31+flake*.16+tiny*.12);
  float stipple=mask(.12,.76,.53*broken+.3*flake+.17*gravel);
  float whiteTail=.0;
  float wear=mask(.59,.88,.25*tiny+.51*broken+.24*flake);
  float silver=mask(.70,.87,flake*.43+tiny*.35+gravel*.22);
  float stripe=.0,etch=.0,veins=.0,stars=.0,rim=.0,laces=.0;
  float flow=0.;
  float elevation=broken*.019+flake*.009+tiny*.0036+gravel*.0013+jell*.005;
  float fleck=0.;
  vec3 ink=mix(vec3(.0051,.0112,.022),vec3(.052,.098,.119),cream);
  ink=mix(ink,vec3(.074,.120,.141),.34*stipple);
  vec3 ivory=mix(vec3(.244,.319,.324),vec3(.71,.719,.613),stipple);
  float luma=.0;
  float pearl=0.;
  if(part<.5 || eyelid){
    float bow=mask(.54,.29,u),chin=mask(.151,.023,u);
    float skirt=.31+.063*u+.024*sin(u*11.3)+.026*sin(u*27.)+.043*(broken-.5)+.028*(flake-.5);
    float bib=mask(skirt-.018,skirt+.035,v)*mask(.791,.536,u);
    bib*=.79+.21*mask(.29,.61,jell);
    bib+=.17*wear*mask(.198,.385,v);
    float ribs=(.5-v)*(95.+10.*sin(5.1*u)-15.*mask(.40,.62,u))+.06*sin(32.*u)*(.5-v);
    float rib=lines(ribs+.5,.057)*sat(rig.w);
    float sideRib=lines(ribs+.65,.066)*sat(rig.w);
    float fold=sat(rig.w)*(.34+.66*cos(ribs*TAU));
    ink=mix(ink,ivory,sat(bib));
    ink*=1.-.71*rib+.157*sideRib-.095*fold;
    elevation-=.0058*rib;
    // A broken white saddle, an ink-black jaw line, pale tubercles.
    float jaw=mask(.0065,.001,abs(v-rig.z))*mask(.282,.27,u);
    float node=max(0.,-rig.w);
    ink=mix(ink,ivory,.48*node);
    ink*=1.-.94*jaw;
    ink+=vec3(.052,.076,.074)*pow(node,2.);
    ink+=vec3(.052,.079,.091)*mask(.17,.317,v)*wear;
    float spot=mask(.0,.9,fractal3(p*1.35+side*21.+.25*broken));
    ink+=vec3(.109,.109,.096)*mask(.63,.78,spot)*mask(.15,.24,v);
    float dorsal=mask(.26,.07,v);
    // Thin currents are drawn in skin space so they travel with the musculature.
    float s=v-.014*sin(14.*u)-.028*sin(5.6*u+.95)+.015*(jell-.5);
    float warp=.064*(light-.49)+.010*(broken-.5);
    float tidal=s+warp+.019*sin(14.*u+8.*v);
    float meridian=(tidal*35.+.23*sin(34.*u+3.*jell)+.13*flake);
    float atlas=mask(.54,.81,.54*light+.32*jell+.14*broken);
    float pools=mask(.76,.36,.32*broken+.53*light+.15*flake);
    float wave1=band(.098,.149,.279,.342,s);
    float wave2=mask(.072,.002,abs(s-.138-.032*sin(u*12.)));
    float rivers=lines(meridian,.018)*wave1*(.074+.43*pools)*(.21+.79*atlas);
    float tide=lines(tidal*9.6+.64,.0085)*wave2;
    float poolsA=lines(5.2*light+1.08*jell+.21*broken,.008)*wave1;
    float arm=mask(.017,.001,abs(tidal-.211-.021*sin(11.*u+.33)));
    etch=(rivers+.47*tide+.132*poolsA+.053*arm)*bumpMask(u);
    float path=mask(.264,.082,abs(s-.176));
    stars=path*mask(.18,.64,light+.11*broken);
    stripe=mask(.084,.0,abs(tidal-.199))*bumpMask(u);
    float medallion=mask(.034,.005,abs(tidal-.189));
    rim=(node*node*.171+sideRib*.019+rivers*.35);
    fleck+=.11*spray(p*vec3(3.,16.,9.),.146,.38);
    laces=(.21*wave1+.79*wave2)*broken;
    pearl=dorsal*.44+mask(.32,.5,v)*.19;
    flow=u;
    float rootShadow=exp(-sq((p.x-.36)*1.37)-sq((p.y+.51)*3.13))*mask(.56,1.32,abs(p.z));
    ink*=1.-.368*rootShadow;
  }else if(part<2.5) {
    float fin=1.-step(1.5,part);
    float chord=.5-.5*cos(TAU*uv.y);
    float top=mask(-.1,.1,restN.y);
    float fringe=mask(.36,.0,chord)+mask(.86,1.,chord);
    float blade=mask(.02,.67,u);
    float marbling=mask(.38,.76,broken*.42+flake*.16+jell*.42);
    float lacy=mask(.48,.76,broken*.47+flake*.27+tiny*.26);
    float root=(.23*u+.49*blade+.19*marbling)+.12*fringe;
    float pale=fin*root*(.82-.49*top)+(.29+.24*lacy)*fringe;
    float web=mix(1.,mask(.071,.261,u+.037*(broken-.5)),fin);
    pale*=web;
    pale+=(1.-fin)*(.58*(1.-top)*(.38+.62*blade)+.16*marbling);
    ink=mix(ink,ivory,sat(pale));
    float veinsUV=(u+.028*chord+.017*(jell-.5)+.016*(broken-.5))*mix(40.,50.,fin);
    float ribbon=(.48+.32*marbling+.20*broken);
    veins=lines(veinsUV,.018)*ribbon*mask(.04,.65,chord)*blade;
    veins+=.19*lines(veinsUV*.48+.25,.071)*mask(.05,.48,chord);
    float map=lines(4.2*light+1.31*jell,.019);
    rim=(mask(.04,.0,chord)+mask(.976,1.,chord))*(.4+.6*marbling);
    rim*=web;
    stripe=fringe*blade*.9+.21*marbling;
    etch=(.28*veins+.19*map+.22*rim)*blade;
    pearl=blade+.25*chord;
    stars=(.32+.52*blade+.29*fringe)*ribbon;
    stars*=.536+.464*web;
    ink*=.718+.282*web;
    laces=.19+.56*blade;
    flow=mix(.91+.09*u,.344+.36*u,fin);
    elevation+=.002*veins;
  }else if(part<3.5){
    rim=.12*mask(.65,.96,u);
    stars=.56*broken;flow=.67;pearl=.22;
  }else if(part>11.5){
    ink*=.018;flow=.26;
  }
  if(eyelid){
    float s=uv.y;
    float turns=uv.x*TAU;
    float rough=fractal3(p*vec3(24.,45.,38.));
    float folds=sin(s*51.+1.92*rough+.21*sin(turns*17.));
    float grooves=lines(s*6.23+rough*.46+.3*light,.068);
    float skin=mask(.0,.3,s);
    float film=mask(.104,.0,s);
    ink*=.21+.79*skin;
    float lid=mask(.72,.232,s);
    ink*=1.-.38*grooves*mask(.15,.6,s)*lid;
    ink+=vec3(.037,.014,.004)*g((s-.039)*35.);
    ink+=.012*wear*lid;
    elevation=mix(elevation,.006*rough+.0012*gravel+.001*folds+.001*film,lid);
    rim=mix(rim,g((s-.023)*173.)*.155,lid);
    etch=mix(etch,.014*film*(.38+.62*tiny)+.028*grooves*mask(.36,.73,s),lid);
    stars*=1.-lid;
    laces*=1.-lid;
    fleck*=1.-lid;
    flow=mix(flow,.283,lid);
    pearl=mix(pearl,.143,lid);
  }
  float dust=spray(p*11.3+18.,.154,.26);
  float mist=spray(p*29.4-3.,.173,.42);
  float salt=spray(p*87.5,.15,.30);
  float macro=mask(.057,.006,length(fwidth(p)));
  float flakes=spray(p*4.94,.118-.032*macro,.105)*(1.-.412*macro);
  float star=dust*.37+mist*.115+salt*.138+flakes*1.86;
  float k=mask(.08,.62,broken+.21*light);
  float glint=.27+.73*mask(.18,.96,n3(p*4.67+vec3(uClock*.39,0.,-uClock*.40)));
  float efflorescence=(star*(.32+stripe*1.8)+.012*wear)*stars*k;
  float onset=abs(flow-.283)+.11*(broken-.5)+.018*(tiny-.5);
  float opened=mask(onset-.047,onset+.035,uFront);
  float flare=g((onset-uFront+.012)*15.)*uFever;
  float tip=mask(.71,.95,flow);
  float lineGold=(etch+.094*rim+fleck*.18)*(.29+.71*glint);
  float fragments=efflorescence*(.6+2.84*glint);
  b.gleam=(lineGold*2.87+fragments*10.+.022*laces)*opened;
  b.gleam+=flare*(9.*fragments+2.5*lineGold+.15*stars);
  float orbital=length((p.xy-vec2(1.408,.076))*vec2(.72,1.));
  if(part<.5 || eyelid)b.gleam*=mix(.072,1.,mask(.134,.541,orbital));
  b.gleam*=uPattern;
  b.roughness=clamp(.34+.13*stipple+.09*gravel-.18*uWet,.125,.72);
  if(abs(part-5.)<.1)b.roughness*=.53+.47*mask(.03,.16,uv.y);
  b.dye=ink*(.87+.21*gravel+.12*flake)+.079*silver+.13*wear*broken;
  b.relief=elevation;
  b.mineral=sat(.39*laces+.8*efflorescence+wear*.23);
  b.fleck=sat((flare+.42*opened)*.84+.16*cream);
  b.pearl=pearl;
  return b;
}
vec3 perturbNormal(vec3 p,vec3 N,float h){
  vec3 dx=dFdx(p),dy=dFdy(p);
  vec3 R1=cross(dy,N),R2=cross(N,dx);
  float det=dot(dx,R1);
  vec3 grad=sign(det)*(dFdx(h)*R1+dFdy(h)*R2);
  return normalize(max(1.e-9,abs(det))*N-grad);
}
void main(){
  if(uMirroring>.5&&vPos.y<uSurface)discard;
  if(uMoult>1.21 && abs(vInfo.y-5.)<.01 && vBind.z<0.)discard;
  float opening=10.;
  if(uMoult>-.37)opening=splitCoat(vBind);
  if(opening<.0)discard;
  vec3 V=normalize(uEye-vPos);
  Pigment b=pigment(vBind,normalize(vRestN),vUv,vInfo);
  if(vInfo.y>.9&&vInfo.y<2.1&&vUv.x<.171){
    vec2 chest=vec2((6.08-vBind.x)*.0625,vInfo.z);
    Pigment c=pigment(vBind,normalize(vRestN),chest,vec4(0.,0.,.262,vInfo.w));
    float w=mask(.171,.014,vUv.x);
    b.dye=mix(b.dye,c.dye,w);
    b.relief=mix(b.relief,c.relief,w);
    b.mineral=mix(b.mineral,c.mineral,w);
    b.fleck=mix(b.fleck,c.fleck,w);
    b.gleam=mix(b.gleam,c.gleam,w);
    b.pearl=mix(b.pearl,c.pearl,w);
  }
  vec3 baseNormal=normalize(vNorm);
  vec3 facet=normalize(cross(dFdx(vPos),dFdy(vPos)));
  float shoulder=(vInfo.y>.9&&vInfo.y<2.1?band(.016,.09,.262,.371,vUv.x):0.);
  vec3 skinNormal=normalize(mix(baseNormal,facet,.46*shoulder));
  vec3 N=perturbNormal(vPos,skinNormal,b.relief*.83);
  vec3 L=uSun;
  float mu=dot(N,L), nv=sat(dot(N,V));
  float scattering=.5+.5*dot(N,UP);
  float rim=pow(1.-nv,3.);
  vec3 R=reflect(-V,N);
  float high=mask(-.28,.86,R.y);
  float shadow=penumbra(vPos,N)*waterShadow(vPos);
  float control=mix(.29,1.,shadow);
  float north=mask(-.42,.93,mu);
  float depth=max(0.,uSurface-vPos.y);
  float broken=netLight(vPos);
  float d=length(uEye-vPos);
  float window=skyTransmission(depth*.53);
  float pool=mix(1.,.49+broken*1.62,uEnvironment.x);
  vec3 source=uKey*(window*pool)*control;
  vec3 direct=source*(.21+.79*max(.0,mu))*(.63+.37*north);
  vec3 glow=mix(uAmbient*.35,uAmbient*1.28,scattering);
  vec3 submerged=(glow+direct)*b.dye;
  float f=specGGX(N,V,L,b.roughness);
  float fresnel=.029+.87*p5(1.-nv);
  submerged+=source*f*.052;
  submerged+=fresnel*(uVeil*(.13+.48*high)+uKey*pow(sat(dot(R,L)),25.)*.76);
  submerged+=uVeil*rim*b.pearl*.23;
  submerged+=uKey*b.pearl*.14*pow(sat(dot(-V,L)),4.)*mask(.25,-.94,mu);
  vec3 heated=sunScatter(vPos);
  float hot=sat(dot(N,normalize(uEmber.xyz-vPos)));
  submerged+=heated*(.06+.92*hot)*(.14+b.dye);
  vec3 coins=mix(vec3(.099,.595,.88),vec3(1.,.537,.134),sat(uGold+b.fleck*.41));
  coins=mix(coins,IVORY,mask(2.4,7.,b.gleam)*.76);
  vec3 luminous=coins*b.gleam*(.58+uGold*.6+uFlame);
  submerged+=luminous;
  if(uWet>.001&&uEnvironment.x<.48){
    // The outer layer has its own horizon. Low-frequency striations slide
    // aft and down over skin detail, then break up on the drying back.
    vec3 q=vBind*vec3(.094,.159,.306)+uClock*vec3(.137,.232,-.017);
    vec4 flow=textureLod(uCloudNoise,q,.469);
    float ripples=n3(q*vec3(36.,18.,34.)+flow.rga*3.72);
    float film=mask(.064,.577,flow.r*.46+flow.g*.31+ripples*.23);
    float moisture=uWet*mask(-.132,.269,vPos.y)*(.48+.52*film);
    float wrinkles=(flow.b-.5)*.00532+(ripples-.5)*.00379;
    vec3 wet=perturbNormal(vPos,normalize(mix(N,skinNormal,.493)),wrinkles);
    vec3 reflection=reflect(-V,wet);
    float theta=sat(dot(wet,V));
    float surfaceF=.021+.959*p5(1.-theta);
    float above=mask(-.237,.062,reflection.y);
    vec3 skyDir=normalize(vec3(reflection.x,max(.003,abs(reflection.y)),reflection.z));
    vec3 sky=textureLod(tUpper,skyUV(skyDir),.513+1.847*(1.-film)).rgb;
    vec3 polish=mix(.046*uHorizon,sky,above);
    float hotSpot=sqrt(max(0.,2.-2.*dot(reflection,L)));
    vec3 pin=uKey*shadow*(g(hotSpot/.141)*.39+g(hotSpot/.058)*3.441);
    submerged*=1.-moisture*(.093+.29*surfaceF);
    submerged+=moisture*(polish*surfaceF*(.337+.624*control)+pin*(.1+.481*surfaceF));
  }
  if(opening<.73)submerged=seamFire(submerged,vBind,opening);
  vec3 finalColor=attenuate(submerged,vPos);
  color=vec4(max(vec3(0.),finalColor),1.);
}
