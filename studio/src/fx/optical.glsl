// Veiling glare and small internal reflections. Gate each source in world
// space, and refer to the opaque depth buffer before producing lens ghosts.
uniform sampler2D tDepth;
uniform vec4 uOptical;
uniform vec3 uSunPin;
uniform sampler2D tSunGate;

float apertureShape(vec2 p,float radius,float blur){
  float r=length(p);
  float a=atan(p.y,p.x)+.083;
  float blade=cos(mod(a,TAU/8.)-PI/8.);
  return mask(radius+blur,radius-blur,r*blade);
}
float starRay(vec2 p,float len,float width){
  float along=abs(p.x);
  float crossAxis=abs(p.y);
  return exp(-crossAxis/(width+.007*along))*
    g(along/len)/(1.+.27*along/len);
}
vec3 opticalSource(vec2 uv,vec4 proj,float amount,vec3 tint,float sun){
  if(proj.w<.0001 || amount<.00001)return vec3(.0);
  vec2 screen=.5+.5*proj.xy/proj.w;
  vec2 border=min(screen,1.-screen);
  float gate=mask(-.136,.051,min(border.x,border.y));
  if(gate<.0001)return vec3(.0);
  if(sun<.5){
    float z=linearDepth(textureLod(tDepth,clamp(screen,vec2(.002),vec2(.998)),.0).r);
    gate*=mask(.876,.991,z/proj.w);
  }
  if(gate<.0001)return vec3(.0);
  vec2 aspect=vec2(uLens.y,1.);
  vec2 st=(uv-.5)*aspect,origin=(screen-.5)*aspect;
  vec2 p=st-origin;
  float r=length(p);
  float px=1./uScreen.y;
  float k=.89+sun*.79;
  vec2 point=spin(uOptical.z)*p;
  vec2 q=spin(PI*.268)*point;
  float line=.69*starRay(point,.169*k,.00114+px*.326);
  line+=.237*starRay(point,.381*k,.00077+px*.231);
  line+=.312*starRay(point.yx,.043*k,.00086+px*.161);
  line+=.349*starRay(q,.066*k,.00047+px*.182);
  line+=.271*starRay(q.yx,.036*k,.00063+px*.184);
  float aura=.231*exp(-r/(.024*k))+.079*exp(-r/(.092*k));
  float halo=(.027*g((r-.209*k)/(.013*k))+.051*g(r/(.096*k)))*uOptical.w;
  vec3 near=tint*(line+1.72*aura+halo);
  float off=length(origin);
  float bas=mask(.036,.31,off);
  vec2 a=normalize(origin+vec2(.0000001)),b=vec2(-a.y,a.x);
  vec2 g0=vec2(dot(st,a),dot(st,b));
  vec3 ghosts=vec3(.0);
  vec2 glass=g0+vec2(.472*off,.0);
  float lens=apertureShape(glass,.061*k,.011);
  ghosts+=vec3(.106,.317,.628)*lens*(.36+.64*mask(.026,.059,length(glass)));
  vec2 spec=g0+vec2(1.53*off,0.);
  float lens2=apertureShape(spec,.103*k,.088);
  ghosts+=vec3(.626,.207,.074)*lens2*.7;
  ghosts+=vec3(.33,.68,.82)*apertureShape(spec,.041*k,.012)*.361;
  vec2 flare=g0+vec2(.89*off,.0);
  ghosts+=vec3(.317,.561,.119)*g2(flare*87.)*.86;
  ghosts+=vec3(1.,.65,.41)*g2((g0+vec2(.987*off,.0))*127.)*.81;
  return (near+ghosts*bas*uOptical.w*.032)*(amount*gate);
}
vec3 optics(vec2 uv){
  vec3 c=vec3(0.);
  if(uOptical.x>.0001)c+=opticalSource(uv,uVP*vec4(uEmber.xyz,1.),uOptical.x,vec3(1.,.425,.148),.0);
  if(uOptical.y>.0001){
    float area=texelFetch(tSunGate,ivec2(0),0).r;
    c+=opticalSource(uv,uVP*vec4(uSunPin,0.),uOptical.y*area,vec3(1.,.712,.371),1.);
  }
  return c;
}
