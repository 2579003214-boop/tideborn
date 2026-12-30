in vec4 aRoot;
in vec4 aTilt;
in vec4 aPolyp;
in vec4 aVein;
out vec3 vPoint;
out vec3 vN;
out vec4 vEdge;
flat out vec3 vLife;
out float vHeight;
vec3 orient(vec3 v){
  vec4 q=aTilt;
  return v+2.*cross(q.xyz,q.w*v+cross(q.xyz,v));
}
void main(){
  vec3 N=orient(normal);
  vec3 p=orient(position);
  float size=aRoot.w;
  float tip=position.y;
  float flex=sq(tip)*aPolyp.w;
  float phase=uClock*.77+dot(aRoot.xz,vec2(.56,.29))+aPolyp.z*.367;
  float tide=sin(phase-.71*tip+.39*p.x)+.289*cos(1.972*phase-1.92*tip+1.47*p.z);
  float second=.022*sin(2.96*phase-1.196*p.x+4.32*tip);
  p.xz+=flex*vec2(.079*tide+second,.042*sin(phase-.124*p.z)+second*.79);
  p.y-=flex*.011*tide*tide;
  vec3 world=aRoot.xyz+p*size;
  float distance=max(.011,viewZ(world));
  float width=aVein.x*size;
  float px=2.*uLens.x*distance/uScreen.y;
  float projected=width/max(.00001,px);
  float w=max(px*.427,width);
  float coverage=mask(.0,.438,projected);
  float offset=aVein.y;
  if(offset==0.){
    world+=N*w;
  }else{
    vec3 D=normalize(uEye-world);
    vec3 B=normalize(cross(N,D));
    world+=B*offset*w;
    N=normalize(D+B*offset*.83);
  }
  vPoint=world;vN=N;
  vEdge=vec4(aVein.z,aVein.w,offset,coverage);
  vHeight=tip;
  vLife=aPolyp.xyz;
  gl_Position=uVP*vec4(world,1.);
}
