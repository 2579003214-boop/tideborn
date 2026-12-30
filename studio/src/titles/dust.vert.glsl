in vec4 aLand;
in vec4 aFlow;
out vec2 vPix;
out vec3 vFlux;
out float vFlat;

mat2 turnInk(float a){vec2 c=vec2(cos(a),sin(a));return mat2(c,vec2(-c.y,c.x));}
vec2 driftInk(vec2 end,vec2 axis,float t){
  // Each filament leaves a moving crest. The tangent retains a curl
  // until the last few lengths of the stroke.
  float ease=mask(.0,1.,t);
  float q=1.-ease;
  float r=length(end);
  float roll=.22*sq(q)+(.41+.323*aFlow.y)*q;
  roll+=.103*q*cos(6.77*t+4.11*aLand.w);
  float arc=mix(.266+.079*aFlow.x,.513,aFlow.y)*q;
  vec2 e=turnInk(roll+q*aLand.w*.306)*axis;
  float b=sin(TAU*(aFlow.x+t))*.0256+sin(4.3*r+8.03*t)*.024;
  return e*(arc+r*ease)+vec2(-e.y,e.x)*b*sin(PI*ease);
}
void main(){
  vec2 st=aLand.xy;
  float order=brush(st,aLand.z);
  float t=uPen.y;
  float finish=order+.194+.292*(aFlow.z-.5)+.156*aLand.w;
  float span=.452+.816*aFlow.y;
  float k=(t-finish)/span+1.;
  if(k<0.||t>finish+.244){
    gl_Position=vec4(3.,3.,3.,1.);
    vPix=vec2(0.);vFlux=vec3(0.);vFlat=1.;
    return;
  }
  vec2 goal=paperPoint(st);
  vec2 axis=normalize(goal+vec2(.000001));
  vec2 centre=driftInk(goal,axis,k);
  vec2 p0=driftInk(goal,axis,k-.0037/span);
  vec2 p1=driftInk(goal,axis,k+.0037/span);
  vec2 motion=.47*uScreen.y*(p1-p0);
  vec2 major=normalize(motion+vec2(.000031,.000001));
  float flare=pow(aFlow.w,5.);
  float lens=mask(1.,.069,k)*sq(aFlow.z)*.0039;
  float grain=.00115+.00216*flare;
  float w=max(.957,(grain+lens)*uScreen.y);
  float h=length(motion);
  vFlat=clamp((grain*uScreen.y)/w,.08,1.);
  float run=sqrt(w*w+h*h);
  float flux=sq(vFlat)*w/run;
  vPix=2.*uv-1.;
  vec2 off=(major*(vPix.x*run)+vec2(-major.y,major.x)*(vPix.y*w))/uScreen.y;
  gl_Position=vec4((centre+off)*vec2(2./uLens.y,2.),0.,1.);
  float light=mask(.02,.431,k)*mask(finish+.211,finish-.003,t)*mask(-1.08,-.518,t);
  float spark=p4(.5+.5*sin(13.163*aLand.x+19.78*aFlow.x+t*(11.47+9.59*aFlow.z)));
  float aged=mask(.648,.946,k);
  float glow=.348+.581*aged+1.53*spark;
  vec3 tint=mix(GOLD,IVORY,sat(aFlow.x*.719+.208*aged+.073*spark));
  tint=mix(tint,vec3(.136,.743,1.),mask(.81,.99,aFlow.z)*(1.-aged));
  vFlux=tint*(.25+.68*flare)*light*glow*flux;
}
