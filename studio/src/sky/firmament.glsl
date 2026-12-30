uniform sampler2D tWeather;

vec3 glints(vec2 st,float rate,float pixel,float chance,float seed){
  vec2 uv=st*rate+vec2(seed,.27*seed),id=floor(uv);
  vec2 q=fract(uv)-.5;
  vec4 dice=random4(id+seed);
  vec2 v=q-.527*(dice.xy-.5);
  float sz=rate*pixel;
  float s=.046+.101*p5(dice.z);
  float gate=mask(chance+.019,chance-.02,dice.w);
  float energy=.064+3.27*p5(p5(dice.z));
  float r=max(s,sz*.675);
  float star=exp(-dot(v,v)/(r*r))*sq(s/r);
  float edges=mask(.52,.38,max(abs(q.x),abs(q.y)));
  vec3 tint=mix(vec3(.31,.603,1.),vec3(1.,.812,.551),dice.x*dice.x);
  if(dice.z>.956 && v.y*v.y+v.x*v.x<.146) {
    float x=g(v.x*31.)*g(v.y*4.38),y=g(v.y*28.)*g(v.x*3.52);
    float air=.67+.33*sin(dice.z*348.4+uClock*(1.01+dice.x));
    star+=air*.12*(x+y);
  }
  return star*gate*tint*energy*edges;
}
vec3 galaxy(vec3 D,float pixel){
  vec3 pol=normalize(vec3(.467,.827,.369));
  vec3 T=normalize(cross(vec3(.0,.0,-1.),pol));
  float t=dot(D,T);
  vec3 q=vec3(t,dot(D,pol),dot(D,cross(pol,T)));
  vec4 dust=textureLod(uCloudNoise,q*vec3(.693,1.17,.59)+vec3(.13,.28,.74),.0);
  vec4 clouds=textureLod(uCloudNoise,q*vec3(1.86,2.28,1.37)+.14*dust.xyz,.0);
  float h=q.y+.093*(dust.z-.5)+.052*(clouds.y-.5);
  float wide=g(h*4.27);
  float strand=g((h+.043*(dust.y-.5))*11.6)*mask(.34,.84,clouds.z);
  float chasm=g((h-.031+.042*(dust.w-.5))*25.)*mask(.17,.74,clouds.x);
  float near=mask(.27,.90,dust.x*.72+.28*clouds.y);
  float bright=(.194+.753*near+.053*clouds.x);
  vec3 cloud=mix(vec3(.006,.036,.072),vec3(.078,.054,.117),mask(-.4,.27,t));
  cloud*=wide*bright+strand*.523;
  float light=mask(.058,.396,D.y);
  vec2 st=vec2(atan(D.x,-D.z),asin(clamp(D.y,-1.,1.)));
  vec3 stars=glints(st,48.,pixel,.048,21.);
  stars+=glints(st,111.,pixel,.187,173.)*(.331+wide);
  stars+=glints(st,231.,pixel,.574,67.)*(.214+2.97*strand+.74*wide);
  float silk=.041*pow(max(0.,clouds.w),4.)*mask(.53,.864,dust.x)*wide;
  vec3 c=(cloud+stars*2.12+silk*vec3(.49,.62,1.))*(1.-.79*chasm);
  return c*light*uLuminous.y;
}

// A warm descending veil at the upper border of the night sky. A prism
// of light is bent along the same axis as the underwater caustics.
vec3 curtain(vec3 D){
  vec2 az=vec2(atan(D.x,-D.z),D.y);
  float t=uClock*.021;
  float h=az.y-.36-.117*sin(az.x*2.27+1.12);
  vec4 ink=n4(vec2(az.x*3.24+t*.77,h*.92+t*.42));
  h+=.117*(ink.x-.5)+.085*sin(az.x*4.33+t);
  float k=.41+.59*(n2(vec2(az.x*74.+h*.54+t*.57,t*.22))-.21);
  float along=exp(-h*6.73);
  float val=mask(-.074,.08,h)*min(1.,along)*k*(.18+.82*ink.z);
  vec3 color=mix(vec3(.034,.206,.176),vec3(.173,.093,.217),mask(-.021,.23,h));
  return color*val*uCirrus.z;
}

vec3 cirrus(vec3 D,vec3 base,float mu){
  float t=uClock;
  vec2 projected=D.xz/max(.097,D.y+.15);
  vec2 p=rot2*projected;
  vec2 wind=vec2(t*-.0097,t*.00764);
  vec2 mid=vec2(1.87,1.23)*p+wind;
  vec2 rm=n4(mid*.62).bg;
  vec2 warp=mid*vec2(.51,2.79)+rm*vec2(.74,1.39)+31.37;
  float span=fractal(warp*.88+wind*.45);
  float veil=fractal(warp*vec2(.72,4.1)+span*.61);
  float white=mask(.436,.758,span*.674+veil*.326);
  white*=mask(-.03,.39,D.y)*mask(.87,.314,D.y);
  float edge=g((span-.603+veil*.055)*17.73)*white;
  vec3 cloud=mix(uHazeSky,uCloudTop,mask(.029,.364,D.y));
  float horizon=pow(sat(mu),5.87);
  cloud+=uCloudKey*(.212+.74*horizon)*(.4+.6*veil);
  cloud+=uCloudKey*(.16+.23*horizon)*edge;
  return mix(base,cloud,sat(white*uCirrus.x));
}
float craters(vec2 p,float size){
  vec2 uv=p*size;
  vec2 cell=floor(uv);
  vec2 r=fract(uv);
  vec4 rnd=random4(cell);
  float d=length(r-(.29+.42*rnd.xy));
  float a=.049+.233*rnd.w;
  return (mask(a+.019,a-.052,d)*-.341+g((d-a)*43.)*.245)*mask(.64,.91,rnd.z);
}
vec3 lunarStone(vec2 p){
  float z=sqrt(max(.0,1.-dot(p,p)));
  vec3 N=normalize(vec3(p,z));
  vec4 sea=textureLod(uCloudNoise,N*.618+.43,.0);
  vec4 rock=textureLod(uCloudNoise,N*2.443+.13*sea.rgb,.0);
  float basin=mask(.26,.67,.48*sea.g+.33*sea.r+.19*rock.b);
  float tiny=craters(p,11.07)+.67*craters(p,31.12)+.43*craters(p,71.83);
  float gray=clamp(.283+.64*basin+tiny+.17*(rock.x-.5),.12,1.1);
  vec3 film=mix(vec3(.002,.006,.016),vec3(.016,.044,.068),gray);
  return film*(.23+.77*z);
}
// Thin, radial plasma streamers in the exposed upper atmosphere. The
// polar coordinate lives on a unit circle, avoiding a seam at the limb.
vec3 chromosphere(vec2 q,float r,float edge,float roughness){
  vec2 u=q/max(.00001,r);
  float h=r-1.;
  vec2 along=vec2(-u.y,u.x);
  vec4 plume=textureLod(uCloudNoise,vec3(.079*u,.026*uClock),.033);
  vec2 axis=u+along*(h*(.57*plume.b-.247));
  vec3 warp=vec3(.329*axis,h*.043+uClock*.011);
  vec4 filament=textureLod(uCloudNoise,warp+.018*plume.gra,.0);
  float lash=n2(axis*128.+vec2(3.74*h,7.81*filament.a)+.497*uClock);
  float strand=mask(.294,.829,filament.g*.631+filament.b*.22+lash*.149);
  float reach=.081+.294*sq(plume.r)+.092*strand;
  float scatter=exp(-abs(h)/reach)*mask(-.012,.023,h);
  float glow=scatter*(.123+.793*strand)*(.241+.769*plume.b);
  float tip=mask(.593,.932,lash)*g((h-.016)*29.)*(.64+filament.r);
  float beads=g((h+.011)/max(.011,.012+edge))*p5(lash)*mask(.773,.486,filament.a);
  vec3 light=vec3(1.,.543,.216)*(.392*glow+.314*tip+5.671*beads);
  if(uDiamond.z>.0001){
    vec2 P=uDiamond.xy;
    vec2 ch=vec2(dot(u,P),dot(u,vec2(-P.y,P.x)));
    float da=atan(ch.y,ch.x);
    float wake=mask(-1.74,-.087,da)*mask(.017,-.032,da)*mask(-uDiamond.w-.012,-uDiamond.w+.074,da);
    float tail=wake*exp(da*1.827);
    float rag=(filament.r-.5)*.066*(1.+abs(da));
    float shine=exp(-sq(da/.058)-sq((h+.017)/(.037+edge)));
    float track=g((h+.016+rag*.47)/(.029+.077*abs(da)));
    float air=g2((q-.979*P)*6.77);
    light+=uDiamond.z*(vec3(1.,.417,.091)*(tail*track*(3.+10.*lash)+air*4.376)
      +vec3(1.,.861,.614)*shine*28.383);
  }
  return light*(1.-mask(.02,.184,roughness))*uLuminous.w;
}
vec3 sunRadiance(vec3 D,float roughness,float pixel){
  vec3 p=polar(D);
  float mu=sat(p.z);
  if(p.z<=.001)return vec3(0.);
  float scale=max(.0001,sin(uSunSize));
  vec2 q=p.xy/scale;
  float r=length(q);
  float edge=max(.00021,(pixel+roughness*.026)/scale);
  float moon=length(q-uEclipse.xy);
  float occlusion=mask(uEclipse.z+edge,uEclipse.z-edge,moon);
  float disc=mask(1.+edge,1.-edge,r);
  float sun=disc*(1.-occlusion);
  float glow=g((r-1.)/max(.002,.013+edge));
  float rim=1.-mask(uEclipse.z,uEclipse.z+.12,moon);
  float core=1.-.23*p4(sat(r));
  float flutter=.93+.14*n3(vec3(q*14.,.19*uClock));
  float filigree=mask(.31,.97,n3(vec3(q*46.,.073*uClock)));
  float spark=filigree*g((r-.988)*63.)*.67;
  float corona=exp(-abs(r-1.)*10.82)*(.62+.38*flutter);
  float silver=(core+spark)*flutter*sun;
  vec3 c=uSolar*(uLuminous.x*silver+uEclipse.w*(glow*.46+corona*.171)*(.36+.64*(1.-rim)));
  if(uLuminous.w>.001&&r<2.43&&r>.557)c+=chromosphere(q,r,edge,roughness);
  return c;
}
vec3 space(vec3 D,float roughness,float pixel){
  float mu=dot(uSun,D);
  vec3 pole=polar(D);
  vec2 q=pole.xy/max(.00001,sin(uSunSize));
  float r=length(q);
  float sharp=1./(1.+roughness*roughness*71.);
  float direct=mask(.12,.74,mu);
  float wide=exp(-max(.0,1.-mu)*7.41);
  float d=sqrt(max(0.,2.-2.*mu));
  float airglow=forwardLobe(mu,.817)*.016+wide*.163;
  float near=exp(-max(.0,r-1.)*2.43)*direct;
  vec3 base=horizonRadiance(D)+uAureole*airglow;
  base+=uAureole*(near*.49+wide*.23);
  if(uLuminous.y>.001 && roughness<.19){
    base+=galaxy(D,pixel)*sharp+curtain(D);
  }
  float brightness=uLuminous.z;
  float haze=unobscured(D);
  if(mu>.126){
    float radial=max(.00018,(pixel+roughness*.053)/max(.0001,sin(uSunSize)));
    float disc=mask(1.+radial,1.-radial,r);
    float dark=disc*mask(uEclipse.z+radial,uEclipse.z-radial,length(q-uEclipse.xy));
    if(dark>.002){
      vec3 moon=mix(lunarStone(q),uCloudBase*.56+.14*uHorizon,uDawn);
      base=mix(base,moon+.073*uAureole,dark*uCirrus.w);
    }
    base+=uAureole*.127*exp(-abs(r-1.)*23.)*mask(.51,1.,r);
  }
  base+=sunRadiance(D,roughness,pixel)*haze;
  base=cirrus(D,base,mu);
  return base*brightness;
}
vec4 cloudStack(vec3 D,float roughness){
  float level=max(.0,log2(max(.625,.41*roughness*uWeatherGrid.x))-.91);
  return textureLod(tWeather,skyUV(D),level);
}
vec3 skyWithWeather(vec3 D,float roughness,vec4 weather){
  float pix=2.*uLens.x/uScreen.y;
  vec3 c=space(D,roughness,pix);
  c=weather.rgb+weather.a*c;
  float mu=sat(dot(D,uSun));
  float mist=exp(-max(0.,D.y)*39.);
  c=mix(c,uHazeSky+uAureole*.427*pow(mu,6.),uCirrus.y*mist);
  c+=uAureole*(.51+.42*uDawn)*(pow(mu,17.)*.159+pow(mu,143.)*.093);
  return max(c,vec3(0.));
}
vec3 sky(vec3 D,float roughness){
  return skyWithWeather(D,roughness,cloudStack(D,roughness));
}
