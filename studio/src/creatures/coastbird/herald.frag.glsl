in vec3 vWorld;
in vec3 vWingNormal;
in vec3 vLocal;
in float vShoulder;
in vec4 vPlume;
in vec2 vVane;
uniform vec4 uTemper;

// The same broken gold line that marked the whale, here split between
// leading edges, tarsus and remiges. Distance in metres in the bind pose.
float filament(float d,float w){
  float a=.71*fwidth(d)+.000015;
  return mask(w+a,max(0.,w-a),abs(d))*min(1.,w/a);
}
float dots(vec2 p,vec2 centre,float size){
  return filament(length(p-centre),size);
}
float aegis(vec3 p,float tone,float tip,float primary){
  vec2 q=vec2(abs(p.z),p.x);
  float c=.056-.018*sin(17.*q.x)-.296*mask(.35,.839,q.x);
  float trail=sin((q.x+.61)*52.);
  float track=filament(q.y-c+.034-.0073*trail,.00093)
    *band(.117,.189,.676,.72,q.x)*mask(-.944,-.511,trail);
  float spine=filament(q.y-c+.062+.019*sin(q.x*27.),.000448)
    *band(.256,.319,.493,.591,q.x);
  float chart=dots(q,vec2(.244,.031),.0036)+dots(q,vec2(.367,.051),.00547)
    +dots(q,vec2(.389,.043),.00134)+dots(q,vec2(.413,.041),.0024);
  float dash=mask(.697,.892,tone)*band(.62,.796,.988,1.,tip)*filament(vVane.y-.5,.0366);
  float taper=mix(.075,.033,mask(.557,.971,tip));
  float last=band(.611,.706,.723,.756,q.x)*filament(vVane.y-.5,taper);
  return max(max(chart,spine),.737*track)+primary*(dash+.816*last);
}
float lightAtWing(vec3 p,vec3 N){
  if(uCast<=.00001)return 1.;
  vec4 q=uLightVP*vec4(p+N*.00148,1.);
  vec3 v=q.xyz*.5+.5;
  if(any(lessThan(v,vec3(.002)))||any(greaterThan(v,vec3(.998))))return 1.;
  vec2 size=vec2(textureSize(uShadow,0));
  vec2 pix=v.xy*size-.5;
  ivec2 ij=ivec2(floor(pix));
  vec2 d=fract(pix);
  float testZ=v.z-.000019-.000024*(1.-sat(dot(N,uSun)));
  vec4 corners=step(vec4(testZ),vec4(
    texelFetch(uShadow,ij,0).r,texelFetch(uShadow,ij+ivec2(1,0),0).r,
    texelFetch(uShadow,ij+ivec2(0,1),0).r,texelFetch(uShadow,ij+ivec2(1,1),0).r));
  return mix(1.,mix(mix(corners.x,corners.y,d.x),mix(corners.z,corners.w,d.x),d.y),uCast);
}
vec3 glassEye(vec3 N,vec3 V,vec3 p){
  vec2 uv=(p.xy-vec2(.1776,.0167))/vec2(.00888,.00857);
  float r=length(uv);
  float grain=n2(vec2(atan(uv.x,uv.y)*35.,r*14.));
  vec3 iris=mix(vec3(.032,.011,.007),vec3(.43,.118,.019),.34+.63*grain);
  iris*=band(.488,.562,.813,.97,r)*(.613-.485*uv.y);
  vec3 R=reflect(-V,N);
  float cloud=mask(-.134,.226,R.y)*.216;
  float gold=g((R.y-.203)*5.33)*mask(-.34,.463,R.x);
  vec3 sky=vec3(.056,.107,.183)*cloud+uHorizon*gold*.36;
  float moon=g2((uv-vec2(.278,.394))*vec2(7.72,9.87))
            +.523*g2((uv-vec2(-.388,.321))*15.);
  float glint=pow(sat(dot(R,uSun)),411.);
  return vec3(.0013,.0031,.0066)+iris+sky+IVORY*(moon*4.59+glint*4.78);
}
void main(){
  if(uMirroring>.5&&vWorld.y<uSurface)discard;
  vec3 V=uEye-vWorld;
  float dist=length(V);
  V/=max(.0001,dist);
  vec3 N=normalize(vWingNormal);
  N*=dot(N,V)<0.?-1.:1.;
  vec3 p=vLocal;
  vec2 uv=vVane;
  vec2 uvS=vec2(p.x,abs(p.z));
  float tip=uv.x;
  float span=abs(p.z);
  float kind=floor(.5+vPlume.x);
  float order=vPlume.z;
  float tone=vPlume.w;
  float fly=step(1.5,kind)*step(kind,6.5);
  float primary=step(1.5,kind)*step(kind,2.5);
  float flank=mask(.091,.163,p.x);
  float pinion=mask(.401,.682,span);
  float lead=mask(-.022,.076,p.x);
  float cap=.0156-.021*mask(.161,.093,p.x)+.0098*mask(.191,.209,p.x)
    +.00416*sin(62.*p.x+.67);
  float shaft=uv.y-.5;
  float edge=abs(shaft)*2.;
  float lips=mask(.692,.991,edge);
  float crest=filament(shaft,mix(.021,.006,tip))*fly;
  float cover=step(3.5,kind)*step(kind,5.5);
  float distal=primary*step(.791,order);
  float d=tip-.174*abs(shaft)+.051*sin(6.8*tip)*shaft*shaft;
  d=mix(d,tip-.00411*edge*(1.-edge)+.00124*sin(63.*tip+6.37*shaft)*edge,distal);
  float barbs=mix(104.,25.,cover);
  float cycle=d*barbs+tone*29.;
  float fine=(.561*sin(TAU*cycle)+.421*sin(TAU*(cycle*1.463+1.83*tone)))
    *mask(.57,.08,fwidth(cycle))*fly;
  // Two orders of interlocking fibres. Filter their carrier frequencies
  // separately so the vane is still satin-smooth in the travelling shot.
  float density=361.*d+tone*71.+step(0.,shaft)*35.1;
  float fibre=density+.239*sin(.577*density)+.083*sin(1.41*density);
  float pitch=fwidth(fibre);
  float close=distal*mask(.729,.141,pitch)*mask(.62,.91,tip);
  vec2 lightness=n4(vec2(density*1.372,edge*1.685+42.*tone)).xw-.5;
  float herringbone=sin(TAU*fibre)*(.77+.273*lightness.x)
          +.626*sin(TAU*(2.726*density+.079*fine))*mask(.211,.064,pitch);
  float split=mask(.252,.449,lightness.y)*mask(.38,.98,edge);
  float barb=close*(.117*herringbone+.341*lightness.x+.103*fine-.413*split);
  float wet=distal*step(vPlume.y,0.)*mask(104.265,104.573,uTime)
           *mask(.7043,.7137,span+.000823*fine);
  float seed=fractal3(p*vec3(68.,276.,212.))-.5;
  float occ=1.,quill=.0,gloss=.0,fire=.0;
  vec3 pearl=vec3(.829,.857,.869);
  vec3 ash=vec3(.317,.427,.541);
  vec3 ink=vec3(.007,.013,.025);
  vec3 pigment=pearl;
  float crown=mask(cap-.0018,cap+.0014,p.y+seed*.0034)
           *mask(.094,.118,p.x+.019*seed);
  float thread=aegis(p,tone,tip,primary);
  float scallop=mask(.889,.984,tip-.087*edge);
  if(kind<.5||kind==12.){
    float shadow=band(-.173,-.036,.05,.106,p.x)*mask(.019,.057,span);
    occ=1.-.284*shadow-.312*mask(-.079,-.187,p.x);
    pigment=mix(pearl,ash,mask(.001,.051,p.y)*.868*mask(.147,.089,p.x));
    pigment=mix(pigment,ink,crown);
    pigment*=1.+.213*seed;
    float eye=length((p.xy-vec2(.1776,.0167))/vec2(.011,.00999));
    pigment=mix(pigment,ink,mask(1.84,1.02,eye));
    occ*=1.-.471*mask(1.81,.814,eye);
    quill=.072+.286*mask(.166,.09,p.x);
    gloss=.232*crown;
    fire=filament(eye-1.157,.061)*mask(.002,.029,p.y)*mask(.184,.172,p.x);
  }else if(kind<6.5){
    float top=mask(-.41,.43,N.y)*(1.-.673*vShoulder);
    float line=mask(.691,.882,span+.021*sin(18.*p.x));
    float charcoal=(.049+.27*primary+.557*pinion+.153*lips-.228*scallop)
                       *(.347+.61*top+.299*primary);
    pigment=mix(pearl,ash,.069+.788*top+.147*pinion);
    pigment=mix(pigment,vec3(.04,.069,.124),sat(charcoal+.381*line));
    pigment=mix(pigment,pearl,crest*.364+.219*scallop);
    pigment*=1.+.076*fine+.19*(tone-.56)-.162*lips+.074*seed;
    pigment=mix(pigment,mix(pearl,ash,mask(.013,.064,p.y)),vShoulder*.713);
    occ*=1.-.181*mask(.109,.036,span);
    occ*=1.-fly*.358*mask(.893,.18,tip);
    quill=(.26+fly*(.32+.258*lips+.156*scallop)+pinion*.136)*(1.-.742*vShoulder);
    gloss=.13+.094*fly;
    fire=thread*(.823+.177*tone);
  }else if(kind==7.||kind==14.){
    pigment=vec3(.646,.074,.021)*(.71+.131*sin(p.x*1693.));
    occ=.689;
    quill=.042;
    gloss=.174;
  }else if(kind==10.){
    float dark=mask(.268,.285,p.x);
    pigment=mix(vec3(.974,.106,.029),vec3(.829,.224,.035),lead*.168+mask(.207,.258,p.x)*.488);
    pigment=mix(pigment,ink,dark);
    pigment*=vPlume.y<0.?.668:1.;
    gloss=.718;
    quill=.083;
  }else{
    pigment=kind==9.?vec3(.039,.026,.022):ink;
    gloss=kind==9.?.663:.044;
  }

  float ndv=sat(dot(N,V));
  float nl=dot(N,uSun);
  float rim=p5(1.-ndv);
  float edgeLight=pow(1.-ndv,2.72);
  float back=pow(sat(-dot(uSun,V)),3.36);
  float cloud=lightAtWing(vWorld,N*(nl>0.?1.:-1.));
  float ao=occ;
  float diff=(.19+.813*sat(.879*nl+.121))*cloud;
  float reflectance=mask(-.67,.948,N.y);
  vec3 diffuse=mix(vec3(.226,.261,.414),vec3(.507,.617,.938),reflectance);
  float fill=sat(.264-.733*N.y);
  diffuse+=uHorizon*(.106+.228*fill);
  float sheet=(1.-sat(nl))*(.26+.768*back)*quill;
  vec3 sunlit=uKey*(diff*.713+.213*sheet);
  vec3 light=(pigment*(diffuse+sunlit))*ao;
  // Pale blue silk in the occluded regions, resinous gold in transmission.
  vec3 tissue=mix(vec3(.461,.281,.263),vec3(1.,.681,.396),.733+.188*fine);
  light+=tissue*uKey*back*sheet*(.069+.254*edge+.28*tip)
    *(.57+.43*cloud)*ao*(.641+.359*fly);
  light+=uKey*(.156+.534*back)*(.116+.577*quill)*edgeLight*(.17+.83*cloud);
  light+=uKey*gloss*min(1.583,specGGX(N,V,uSun,.351))*.087*cloud;
  light+=vec3(.073,.107,.168)*rim*(1.+gloss);
  float rachis=filament(shaft,mix(.041,.013,tip));
  float rib=g((edge-.088)*32.)+g((edge-.147)*46.)*.373;
  light*=1.+barb*(1.-rachis)-.161*close*rib;
  light*=mix(vec3(1.),vec3(.741,.689,.761),wet*(.941+.127*fine));
  light+=IVORY*close*(.193*max(0.,barb+.131)*lips+.147*rachis);
  light+=uKey*wet*(.122*pow(sat(dot(reflect(-V,N),uSun)),43.)+.137*p4(edge));
  light+=mix(GOLD,IVORY,.428)*fire*uTemper.x*(.643+.32*sin(span*43.-uTemper.y*3.14));
  if(kind==8.)light=glassEye(N,V,p);
  vec3 lightPath=exp(-dist*uExtinction);
  light=mix(uHorizon*.31+uVeil*.16,light,lightPath);
  color=vec4(max(vec3(0.),light*uTemper.w),1.);
}
