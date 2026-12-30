// Shallow-focus pin lights suspended below the returning wave. Per-cell
// parallax and point size are functions of depth, never of frame number.
vec3 submerged(vec2 p,float t,vec3 hue,float size,float spread){
  vec2 start=floor(p);
  vec2 f=fract(p)-.5;
  vec4 salt=random4(start);
  float chosen=mask(.69,.99,salt.w);
  vec2 offset=(salt.xy-.5)*.641;
  float age=t*.183+TAU*salt.z;
  offset+=vec2(.076*cos(age+salt.x),.079*sin(age*2.11));
  vec2 delta=f-offset;
  float d=length(delta);
  float w=size*(.471+1.08*salt.x*salt.x);
  float lens=w*(1.+spread*salt.z);
  float flash=.35+.65*sq(.5+.5*cos(t*(1.45+salt.w)+salt.x*79.));
  float k=.013*.022/(.000036+dot(delta,delta))*.15+.94*g(d/w);
  float disk=mask(1.23,.56,d/lens)+.417*g((d/lens-.783)*7.);
  float focal=.38+.62*(1.-salt.z);
  float tone=mix(k,disk*.339,salt.z);
  return hue*chosen*flash*tone*focal;
}
vec3 afterWater(vec3 sea,vec2 p,vec3 N){
  float dusk=uReprise.x,t=uLapse.w;
  vec2 q=(p-uCalm.xy)/uCalm.z;
  float r=length(q);
  vec2 axis=q/max(.0001,r);
  // The echo is propagated in water coordinates. Use the slope's zero
  // crossings to concentrate glints on moving crests and troughs. Compute
  // the line width in the same units, including the footprint of a pixel.
  vec2 h=waveProfile(r);
  float back=waveProfile(max(0.,r-.124)).y;
  float next=waveProfile(r+.124).y;
  float curvature=(next-back)*4.032;
  float k=abs(curvature);
  float lobe=mask(.001,.036,-curvature);
  float peak=clamp(h.y,-.458,.458);
  vec2 warp=q+(.72+1.24*dusk)*N.xz;
  vec2 v=rot2*warp*.083+vec2(.008,.013)*t;
  vec2 fold=n4(v+.182*axis).rg-.5;
  float cloud=fractal(v*1.97+.33*fold);
  float grain=fractal(v*8.24+.421*fold+.009*t);
  float salt=n2(.411*q+1.467*fold+.72*axis);
  float curl=axis.x*axis.y*1.81+.641*(salt-.5);
  float veil=mask(.217,.836,cloud+.124*curl)*mask(58.,8.,r);
  vec3 night=mix(vec3(.0012,.0047,.0126),vec3(.0036,.0247,.0559),sat(.18+.748*veil+.124*grain));
  night+=vec3(.0039,.015,.037)*pow(sat(.44+.76*curl),2.)*veil;
  night*=.718+.458*cloud;
  float inlay=mask(8.02,14.47,t);
  float inkSpace=mix(1.,.041+.959*mask(6.971,10.871,r),inlay);
  float turn=dot(axis,normalize(vec2(.76,.59)+.271*fold));
  float high=pow(sat(.423+.577*turn),2.94);
  float low=pow(sat(.613-.387*dot(axis,vec2(.339,.941))),4.36);
  float copper=mask(.368,.98,grain+.318*(cloud-.574)+.316*high);
  float cold=mask(.226,.86,salt*.649+.357*grain+.33*low);
  float ridge=abs(peak)*mix(4.822,13.678,mask(6.,23.,t));
  float px=max(length(dFdx(q)),length(dFdy(q)));
  float gloss=mask(.006,.065,k)*mask(.016,.297,uCalm.w);
  float width=.061+.72*min(.45,px);
  float decentre=.017*curl+.035*(grain-.5)+.022*salt;
  float dist=peak/max(.00337,k)+decentre;
  float wire=gloss*g(dist/width);
  float foil=gloss*g((dist+.213-.116*salt)/(.39+.246*width));
  float dazzle=mask(.178,.667,copper)*mask(.522,.91,n2(3.64*q+.31*t));
  float light=sat(.026+.946*high+.071*low);
  vec3 blue=vec3(.039,.319,.481);
  vec3 tint=mix(blue,vec3(.337,.803,.887),sat(.245+.475*low+.142*foil));
  float white=(.036*ridge+.121*wire+.018*foil)*(.092+.76*low+.213*high)*(.12+.623*cold+.41*grain);
  float skin=(.129*ridge+.158*foil+wire*(.527+.718*dazzle))*(.371+.629*lobe);
  float gilt=skin*(.08+.92*copper)*light;
  vec3 line=mix(vec3(1.,.392,.14),IVORY,sat(.227+.391*high+.326*wire));
  float tilt=mask(6.539,13.25,t);
  vec3 field=tint*white+line*gilt*uReprise.y*(.237+1.294*tilt);
  field*=mask(.614,2.41,r)*inkSpace;
  // A smaller disturbance arrives on the last piano note. Its faint
  // inner arc clears the strokes of the title before picking up light.
  float age=max(.0,uReprise.w),radius=age*6.276;
  float f=r-radius;
  float packet=g(f/(.167+.485*age))*sq(cos(f*5.23+.342*age));
  float answer=packet*mask(.014,.417,age)*exp(-.95*age);
  float sunset=.48*high+.28*copper+.12*salt;
  field+=answer*mix(blue,IVORY,sunset)*(.049+.743*inkSpace)*(.229+.571*high+.39*cold);
  vec2 layer=warp+fold*.417+.012*t*vec2(1.36,-1.);
  vec3 floating=submerged(layer*.93,t,GOLD,.033,2.176)*1.64;
  floating+=submerged(layer*1.749+27.14,t*.63,ICE,.044,2.788)*.729;
  floating+=submerged(q*.363-3.61*N.xz,t*.517,IVORY,.014,5.39)*.681;
  floating*=mask(1.916,7.2,r)*(.324+.98*ridge+.89*answer)*uReprise.z;
  vec3 c=mix(sea,night,dusk);
  c+=field+floating*mask(6.337,13.123,t);
  return c;
}
