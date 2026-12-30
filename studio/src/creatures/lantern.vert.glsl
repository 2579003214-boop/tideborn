in vec3 node;
in vec3 axis;
in vec4 event;
in vec4 seeds;
uniform float uFront;
uniform float uGold;
uniform float uFever;
uniform float uChart;
uniform float uShatter;
out vec2 vUv;
out vec3 vHue;
out vec2 vBlur;
void main(){
  vUv=uv*2.-1.;
  float t=uFront-event.y+.012*(event.z-.5);
  float phase=t*(5.13+1.91*seeds.w);
  float age=sat(phase);
  float rise=band(-.021,.029,.517,.997,phase);
  float strength=.19+3.92*p5(seeds.x);
  float fade=rise*uFever*uChart;
  if(fade<.00003){
    gl_Position=vec4(2.,2.,2.,1.);vHue=vec3(0);vBlur=vec2(0);return;
  }
  vec3 around=normalize(cross(axis,vec3(.28,1.,0.)));
  vec3 along=normalize(cross(axis,around));
  float angle=TAU*seeds.y+seeds.x+age*(2.3+event.z*3.41);
  float altitude=(.079+.64*p4(seeds.z))*age*(1.19-.48*age);
  vec3 curl=(cos(angle)*around+sin(angle)*along)*age*age*(.017+.13*seeds.z);
  vec3 drift=axis*altitude+curl+vec3(-.47*seeds.w,.183,.061)*age;
  vec3 p=node+drift;
  mat4 m=modelMatrix*living(event.x,node);
  p=(m*vec4(p,1.)).xyz;
  vec4 proj=uVP*vec4(p,1.);
  float px=uScreen.y*.5/(uLens.x*max(.01,proj.w));
  float radius=(.0011+.0045*p4(event.w))*(1.-age*.57);
  float w=px*radius;
  float disc=.527*abs(coc(proj.w))*uScreen.y;
  float width=max(1.23,sqrt(sq(w*1.64)+sq(disc)));
  proj.xy+=vUv*vec2(1.,1.21)*width*proj.w*2./uScreen;
  gl_Position=proj;
  float blink=.35+.65*sq(.5+.5*sin(31.*seeds.z+141.*t));
  float hot=pow(min(1.,(w+.172)/(.691*width)),1.37);
  vec3 hue=mix(vec3(1.,.39,.048),vec3(1.,.873,.511),seeds.w);
  vHue=exp(-uExtinction*length(uEye-p))*hue*(hot*blink*strength*fade);
  vBlur=vec2(mask(.1,1.,disc/(w+.01)),age);
}
