uniform sampler2D tDepth;
uniform vec4 uSeaMist;
uniform float uRange;

// Cold humid air tumbles over the water, flattening as it travels. Integrate
// only as far as the first surface and use the terrain's light-space test.
float wetAir(vec3 p,float d,out float lifting) {
  float h=p.y-uSurface;
  vec3 q=p*vec3(.00692,.035,.00841);
  vec3 drift=vec3(-.0049,.00241,.0013)*uClock*uSeaMist.y;
  vec4 tide=textureLod(uCloudNoise,q*.34+drift*.48,.12);
  vec4 spray=textureLod(uCloudNoise,q+.23*tide.gba+drift,.62);
  float cloud=tide.g*.48+spray.r*.39+tide.b*.13;
  float humid=mask(.352,.688,cloud);
  float scale=.356+1.79*humid;
  float upper=4.69*uSeaMist.z;
  float v=h+1.68*(.47-spray.w)+3.117*(.61-tide.z);
  float sheet=exp(-max(.0,v)/(upper*scale));
  float air=exp(-max(.0,h)*.036);
  float wall=mask(7.,68.,d)*mask(uRange,273.,d);
  lifting=sheet*.81+.19*air;
  float mist=.367*air+sheet*(.147+1.711*humid);
  return wall*mist;
}
void main(){
  float z=linearDepth(texture(tDepth,vUv).r);
  vec3 D=ray(vUv);
  float extent=min(uRange,z/max(.15,-dot(uBasis[2],D)));
  float mu=sat(dot(D,uSun));
  float beta=blue(gl_FragCoord.xy);
  float forward=pow(mu,9.64);
  float silver=pow(mu,39.)*.714+pow(mu,6.47)*.29;
  vec3 ambient=mix(vec3(.0126,.045,.083),vec3(.274,.153,.128),uDawn);
  vec3 back=mix(vec3(.042,.154,.206),vec3(.582,.222,.069),uDawn);
  vec3 direct=back*(.427+.611*forward+.326*silver);
  float loss=.0,light=.0;
  vec3 fog=vec3(0.);
  int samples=uQuality<.58?13:uQuality<1.08?21:31;
  float stride=extent/float(samples);
  float glow=0.;
  for(int i=0;i<31;i++){
    if(i>=samples||extent<6.)break;
    float t=stride*(float(i)+.09+.82*fract(beta+.392137*float(i)));
    vec3 p=uEye+D*t;
    float f;
    float density=wetAir(p,t,f);
    float spot=shadowAt(p,.000682);
    float scattering=.00249*density*stride*exp(-.0036*t);
    loss+=scattering;
    light+=scattering*(.23+.77*spot)*(.47+.913*f);
    vec3 r=p-uEmber.xyz;
    glow+=uPower*scattering/max(.1,dot(r,r));
  }
  fog=ambient*loss+direct*light*uSeaMist.w+glow*GOLD;
  color=vec4(fog*uSeaMist.x,min(1.,z/uRange));
}
