// A thread occupies a variable-width strip towards the lens. The inner
// arms and the four horseshoe structures use actual folded surfaces.
in vec4 aOrgan;
in vec4 aKnots;
out vec4 vOrgan;
out vec4 vSpun;

vec3 thread(float v){
  float ang=aOrgan.y;
  float L=aOrgan.z*aForm.x;
  float seed=aCycle.z;
  float phase=aCycle.x;
  float delay=L*v;
  float lag=phase-delay*.93;
  float s=pow(max(0.,v),1.36);
  float a=ang+.226*s*sin(lag+6.28*seed);
  float w=.653+(.321+.41*sin(ang*4.))*v;
  vec3 rim=contour(ang,.996,lag);
  vec2 r=vec2(cos(a),sin(a)),n=vec2(-r.y,r.x);
  vec2 base=rim.xz;
  float f=.77*uClock+TAU*seed;
  float curl=sin(12.*v+9.*aKnots.y-f*2.)+.52*sin(29.*v+22.*aKnots.z-f*3.3);
  float swing=.56*sin(3.1*ang+f+delay*2.31)+.341*cos(2.*ang-f+delay*3.19);
  float draw=mix(.027,.372,sq(.5+.5*cos(lag+.62)));
  float farSide=.91+.09*cos(ang*7.);
  base+=r*v*(aForm.y*(aKnots.w*.389-.114)+swing*.262+.065*curl-draw);
  base+=n*(v*(.078*curl+.122*sin(f*1.39+ang*2.+v*17.)));
  vec2 tide=vec2(.474*sin(f-.42*delay)+aForm.z*.767,.295*cos(1.159*f-.348*delay));
  base+=tide*delay*.341;
  base+=(.034*sin(4.28*delay-1.23*f)+.088*cos(f+4.28*v))*v;
  float y=rim.y-delay*(1.-.08*swing-.042*farSide);
  y+=.021*v*curl;
  return vec3(base.x,y,base.y);
}
vec3 mouth(float u,float v){
  float angle=aOrgan.y,speed=aCycle.x;
  float s=(aOrgan.z*aForm.x+.53)*v;
  float f=2.*u-1.,edge=abs(f),fold=f*f;
  float reach=sqrt(max(.000001,1.-v*v));
  float wave=speed*.670+TAU*aCycle.z-.821*s;
  float a=angle+.657*s+.241*sin(wave+angle+.674*s)+.119*sin(wave*1.242+3.375*s);
  float tongue=sin(7.327*s+wave+.16*angle)+.442*sin(11.19*s-1.26*wave);
  float radial=.146+.238*v+.047*tongue*v+.048*sin(a+wave*1.21);
  vec3 r=vec3(cos(a),0.,sin(a)),t=vec3(-r.z,0.,r.x);
  float pitch=.732*sin(a*.38+.216*speed+3.541*s)+.821*cos(2.47*s+aKnots.x*TAU)+1.131*s;
  vec3 w=r*cos(pitch)+t*sin(pitch);
  vec3 q=t*cos(pitch)-r*sin(pitch);
  float d=.052+.133*mask(.0,.273,v)+.019*sin(9.81*s+wave);
  // Growth faster at the margin than at the stalk produces coral-like
  // folds. Progressively finer folds are confined to the free edge.
  float flip=cos(angle*2.)*1.711;
  float n=15.71*s+flip+.671*wave+1.13*f+.731*sin(4.43*s+.6*wave);
  float m=2.34*n+1.09*f+.342*cos(6.7*s+wave);
  float k=1.983*m-.851*wave+1.393*f;
  float cut=1.+fold*(.126*sin(n)+.078*cos(m)+.052*edge*cos(k));
  float wide=d*reach*cut;
  float apex=contour(angle,.0,speed).y-.263;
  vec3 base=r*radial+vec3(.0,apex-s+.031*v*tongue,.0);
  base.xz+=vec2(.121*sin(1.73*wave)+aForm.z*.28,.146*cos(1.36*wave))*s;
  base+=w*(f*wide);
  float c=.031*sin(n+.72*f)+.14*f*.61*cos(.59*n+.971);
  c+=fold*(.098*sin(n)+.047*sin(m)+.018*edge*sin(k));
  base+=q*reach*c;
  base.y+=reach*fold*(.041*cos(n)+.017*cos(m)+.007*cos(k));
  base.y+=.047*reach*f*sin(.56*n);
  return base;
}
vec3 clover(float u,float v){
  float b=(2.*u-1.)*2.595;
  float angle=aOrgan.y+.031*sin(aCycle.x-.8);
  vec3 R=vec3(cos(angle),0.,sin(angle));
  vec3 T=vec3(-R.z,.0,R.x);
  vec3 t=R*cos(b)+T*sin(b);
  vec3 p=R*.247+t*(.124+.011*sin(3.*b+angle));
  float stretch=.94+.085*cos(aCycle.x-1.641);
  p*=stretch;
  p.y=exumbrella(angle,0.).y-.216-.64*dot(p,p)+.014*sin(1.27*b+angle);
  float wide=(.024+.0033*sin(14.*b+2.23*angle))*pow(max(0.,sin(u*PI)),.259);
  return p+(t*(1.243*cos(v*TAU))+UP*(.818*sin(v*TAU)))*wide;
}
void main(){
  float kind=aOrgan.x;
  vec2 st=uv;
  vOrgan=aOrgan;
  vSpun=vec4(aKnots.xyz,1.);
  if(kind<.5){
    vRelay=impulse(aOrgan.y,.996);
    vec3 p=thread(st.y);
    vec3 prev=thread(st.y-.0032),next=thread(st.y+.0032);
    vec3 tangent=poseOf(next-prev);
    vec3 n=cross(globalPoint(p)-uEye,tangent);
    vec2 o=normalize(vec2(dot(n,uBasis[0]),dot(n,uBasis[1]))+vec2(1.e-8));
    tissue(p,normalize(next-prev),st);
    float halfWidth=aOrgan.w*(.89+.141*cos(28.*st.y+9.*aKnots.x))*(1.-.81*st.y)*vRhythm.y;
    float defocus=1.11*abs(coc(vRhythm.w))*uScreen.y;
    float support=max(1.11,1.272*halfWidth+.55+.632*defocus);
    vSpun.w=clamp(1.431*halfWidth/support,.0,1.321);
    gl_Position.xy+=(2.*uv.x-1.)*o*(support*2.*gl_Position.w)/uScreen;
  }else if(kind<1.5){
    vRelay=impulse(aOrgan.y,.156);
    vec3 p=mouth(st.x,st.y);
    vec3 ds=mouth(st.x,st.y+.001)-mouth(st.x,st.y-.001);
    vec3 dt=mouth(st.x+.002,st.y)-mouth(st.x-.002,st.y);
    tissue(p,normalize(cross(ds,dt)+vec3(.000000001)),st);
  }else{
    vec3 p=clover(st.x,st.y);
    vRelay=impulse(atan(p.z,p.x),length(p.xz)*.724);
    tissue(p,UP,st);
  }
}
