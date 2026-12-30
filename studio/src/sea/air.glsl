uniform sampler2D uThrough;
uniform vec4 uBubbleLight;

vec3 subaquatic(vec3 D,vec3 p){
  float height=max(0.,uSurface-p.y);
  float m=dot(uSun,D);
  vec2 uv=D.xz/max(.1,D.y);
  vec2 v=(p.xz+uv*max(.39,height))*.712;
  vec3 n=n4(v+uClock*.17).rgb-.5;
  vec2 tilt=n.xy+.32*(n4(rot2*v*3.3-vec2(.12,.17)*uClock).yz-.5);
  vec3 N=normalize(vec3(tilt.x*.318,1.,tilt.y*.318));
  float win=mask(.615,.716,dot(N,D));
  float rip=textureLod(uCaustic,v*.107+.136,2.67).r;
  float mu=mask(.61,.99,D.y);
  vec3 surf=mix(uHorizon+.09*uVeil*rip,uVeil*(.74+.76*rip)+uKey*(.17+.44*mu+.28*n.z),win);
  float decay=exp(-height*.094/max(.04,D.y));
  vec3 c=mix(underSky(D),surf,decay);
  c+=uKey*pow(sat(m),78.)*3.1*mix(.4,1.,decay);
  c+=uKey*pow(sat(m),852.)*11.7;
  return c;
}

vec3 trappedLight(vec3 D,vec3 p,float blur){
  vec3 source=uEmber.xyz-p;
  float d2=dot(source,source)+1.e-8;
  float radius=max(.00001,uEmber.w);
  float b2=radius*radius/d2;
  float w=1.-dot(source*inversesqrt(d2),D);
  float spot=b2*.58;
  float low=w/(spot+.000039+blur*.071);
  float core=exp(-low);
  float glow=exp(-sqrt(max(.0,low))*.61);
  vec3 tint=mix(GOLD,IVORY,core*.851);
  float gain=sat(uPower*.073/(radius*radius+.001));
  return tint*gain*(core*5.4+.52*glow)*min(1.,(b2+.00016)/(b2+.048*blur));
}

// Snell's window is reversed at an air cavity: the outer ring is a
// nearly perfect mirror, the centre transmits a diverging cone.
vec3 cavity(vec3 world,vec3 D,vec3 N,vec3 N2,vec3 inside,float leg,
            float px,float variation,vec3 at,vec3 meanNormal){
  float nv=sat(-dot(D,N));
  float b=sat(1.8/max(1.,px));
  float blur=sq(b);
  float co=sqrt(max(0.,1.-1.7742*(1.-nv*nv)));
  float rp=(nv-1.332*co)/max(.0001,nv+1.332*co);
  float rs=(1.332*nv-co)/max(.0001,1.332*nv+co);
  float R=.5*(rp*rp+rs*rs);
  float spread=.003+min(.17,.32/max(.12,px));
  float mirror=mask(.6612+spread,.6612-spread,nv);
  R=mix(sat(2.*R/(1.+R)),1.,mirror);
  vec3 reflected=reflect(D,N);
  vec3 c=subaquatic(reflected,world);
  c+=trappedLight(reflected,world,blur);
  float ca=textureLod(uCaustic,(seaProject(at)+vec2(.43,.29))*.069,2.4).r;
  vec3 trans=vec3(.0);
  if(R<.999){
    vec3 dd=refract(inside,-N2,.75075);
    vec3 exitPoint=world+inside*leg;
    vec3 aim=exitPoint+dd*(viewZ(world)*.346);
    vec2 coord=frameUV(aim).xy;
    vec2 uv=gl_FragCoord.xy/uScreen;
    coord=mix(coord,uv,.64*blur);
    float room=min(min(coord.x,1.-coord.x),min(coord.y,1.-coord.y));
    float relevance=mask(-.018,.027,room)*mask(.116,.638,-dot(dd,uBasis[2]));
    vec3 interior=textureLod(uThrough,sat(coord),0.).rgb;
    vec3 fallback=subaquatic(dd,exitPoint);
    trans=mix(fallback,interior,relevance);
    trans+=trappedLight(dd,exitPoint,blur)*(.711-.436*relevance);
    float rim=pow(1.-co,4.);
    trans+=(GOLD*rim*.025+ICE*.0141)*(.91+ca);
    trans*=.953+.06*variation;
  }
  vec3 light=mix(trans,c,R);
  float edge=g((nv-.64)/(.031+.071*b));
  float grazing=g((nv-.27)/(.088+.047*b));
  float f=sat(dot(N,normalize(-D+uSun)));
  float glint=pow(f,89.)*.397+pow(f,626.)*3.83;
  float crown=sat(dot(uSun,meanNormal)*.55+.55);
  light+=uKey*((.085*edge+.027*grazing)*(ca+.514)+glint)*(.42+.58*crown);
  // Integrated glints below the area of one pixel. Do not let small
  // mirrors flicker as subpixel highlights cross the raster.
  float pin=.5+.5*sin(variation*197.4+uClock*(3.26+variation*2.24));
  vec3 sparkle=uKey*(.056+.17*ca)*(.29+1.27*pin*pin);
  sparkle+=sunScatter(at)*(.07+.191*pin);
  sparkle*=.423+.586*mask(.31,.89,variation)+2.33*p5(pin);
  light=mix(light,sparkle,.989*mask(3.85,.64,px));
  return min(vec3(36.),attenuate(light*uBubbleLight.x,world));
}
