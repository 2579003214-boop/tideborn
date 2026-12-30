uniform vec4 uLamp;
uniform float uPresence;
in vec3 vFocus;
in vec2 vDisk;
in float vPixel;
void main(){
  vec3 D=ray(gl_FragCoord.xy/uScreen);
  vec3 offset=(vFocus-uEye)/uEmber.w;
  float along=dot(D,offset);
  vec3 diff=D*along-offset;
  float rho=length(diff);
  float pix=max(.003,vPixel);
  float start=1.-mask(4.8,6.9,rho);
  float alpha=mask(1.+.43*pix,1.-.43*pix,rho);
  float aa=max(.0,1.-rho*rho);
  vec3 N=normalize(diff-D*sqrt(aa));
  float nv=sat(dot(N,-D));
  vec3 R=reflect(D,N);
  float time=uClock;
  float flick=1.+.051*sin(time*7.7)+.032*sin(time*17.3+1.78);
  vec3 c=vec3(0.);
  if(alpha>0.){
    vec3 cord=pearlLight(N,D,N,time);
    float F=.029+.89*p5(1.-nv);
    float ridge=g((rho-.934)*34.);
    float arc=g((rho-.767)*57.)*mask(.083,.81,dot(N,uBasis[1]+uBasis[0]));
    // In air only the lower hemisphere of the shell can reflect the sea.
    // The wave caustic texture belongs to the current underwater take.
    float ca=uEnvironment.x>.01?textureLod(uCaustic,R.xz*.378+.08,1.7).r:
      mask(.13,-.48,R.y)*(.09+.269*fractal(R.xz*5.11+vec2(.029*time,-.107*time)));
    vec3 reflection=underSky(R)*(1.+ca*2.)+uKey*pow(sat(dot(uSun,R)),34.);
    vec3 bright=normalize(.664*uBasis[1]-.505*uBasis[0]-D*.71);
    float spot=pow(sat(dot(N,bright)),160.);
    vec3 shell=GOLD*(.047+.22*ridge+.88*arc);
    shell+=reflection*(.17+F)*.68+spot*vec3(4.,4.62,4.79);
    c+=(cord*(1.-F)*uLamp.x*flick+shell*uLamp.z*uPresence)*alpha;
  }
  float rad=max(1.,pix*.79);
  float l=rho/rad;
  float barrel=.135/(.284+l*l)+.091*exp(-l*.91)+.0014;
  vec3 corona=GOLD*barrel*start*uLamp.y;
  vec2 q=vDisk/rad;
  float h=(exp(-abs(q.y)*16.)+.12*exp(-abs(q.y)*5.))*g(q.x*.313);
  float v=exp(-abs(q.x)*14.)*g(q.y*.898);
  vec3 streak=mix(GOLD,vec3(1.,.861,.591),.24)*(h+.63*v)*uLamp.w;
  c+=(corona+streak)*flick;
  c*=exp(-length(vFocus-uEye)*uExtinction);
  color=vec4(max(vec3(0.),c),uPresence*alpha*(.41+.39*uLamp.z));
}
