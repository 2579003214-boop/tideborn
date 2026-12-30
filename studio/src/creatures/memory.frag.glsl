in vec3 vOld;
in vec3 vLight;
in vec3 vView;
in vec4 vTract;
in vec2 vSkin;
uniform vec4 uRemembrance;
in float vDorsal;
void main(){
  vec3 p=vOld,N=normalize(vLight),V=normalize(vView);
  float fill=mask(-.35,.873,N.y);
  float facing=sat(dot(N,V));
  float rim=pow(1.-facing,2.07);
  float gold=pow(sat(dot(normalize(uBasis*vec3(.028,.793,.58)),N)),7.);
  vec3 drift=p*vec3(.93,1.31,1.19);
  float broken=fractal3(drift*2.81+9.8);
  float light=fractal3(drift*.84+.65*broken);
  float marble=n3(p*vec3(5.73,11.32,7.7)+1.46*light);
  float u=vSkin.x,v=min(vSkin.y,1.-vSkin.y);
  float part=vTract.y;
  vec3 pearl=mix(vec3(.187,.315,.394),vec3(.566,.651,.657),.51*marble+.49*light);
  vec3 body=mix(vec3(.006,.016,.043),vec3(.052,.133,.204),fill*light+.139*broken);
  float thread=0.,eyes=0.;
  if(part<.5){
    // The jaw and pale ventral grooves use the same material coordinates
    // as the full-size animal. Suppress frequencies finer than one pixel.
    float skirt=.31+.063*u+.024*sin(u*11.3)+.026*sin(u*27.)+.043*(broken-.5)+.028*(marble-.5);
    float bib=mask(skirt-.018,skirt+.035,v)*mask(.791,.536,u);
    float phase=(.5-v)*(95.+10.*sin(5.1*u)-15.*mask(.40,.62,u))+.06*sin(32.*u)*(.5-v);
    float ribs=cos(phase*TAU)*mask(.62,.14,fwidth(phase))*sat(vTract.w);
    body=mix(body,pearl,bib*(.783+.179*marble-.136*ribs));
    body*=1.-.949*mask(.009,.001,abs(v-vTract.z))*mask(.283,.269,u);
    body+=.216*pearl*max(0.,-vTract.w);
    float orbital=length((p.xy-vec2(1.408,.0758))*vec2(1.,1.07));
    float lid=mask(.243,.134,orbital);
    body*=1.-.946*lid;
    eyes=1.73*g((orbital-.099)*19.23)+.927*g((orbital-.033)*17.7);
    thread=.068*band(.096,.163,.234,.381,v)*mask(.394,.669,light)*mask(.166,.472,orbital);
  }else if(part<2.5){
    float fin=1.-step(1.5,part);
    float chord=.5-.5*cos(TAU*vSkin.y);
    float edge=mask(.21,.0,chord)+mask(.76,1.,chord);
    float vellum=mask(.04,.693,u);
    float back=mask(-.117,.193,vDorsal);
    float pale=(.53*fin+.327*(1.-back))*vellum*(.38+.62*marble)+.34*edge;
    body=mix(body,pearl,pale*mask(.024,.216,u));
    thread=edge*(.045+.128*broken)*vellum;
  }
  float pattern=mask(.479,.91,.37*broken+.41*light+.22*marble);
  float relief=(.044+.186*pattern)*gold;
  vec3 trim=mix(IVORY,GOLD,.42)*(thread+relief+eyes);
  trim+=mix(vec3(.081,.387,.574),IVORY,fill)*rim*(.365+.42*gold);
  color=vec4((body+trim*uRemembrance.z)*uRemembrance.w,1.);
}
