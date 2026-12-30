out vec3 vCore;
out vec3 vAxis;
void main(){
  float a=uv.x*TAU,t=uv.y;
  vec3 p=exumbrella(a,t);
  vec3 N=vec3(.0,1.,.0);
  if(t>.00001){
    vec3 da=exumbrella(a+.004,t)-exumbrella(a-.004,t);
    vec3 ds=exumbrella(a,t+.002)-exumbrella(a,t-.002);
    N=normalize(cross(da,ds));
  }
  tissue(p,N,uv);
  vRelay=impulse(a,t);
  vAxis=poseOf(UP);
  vCore=p;
}
