// The inverse of the upper ocean view. Trace to the corrugated underside,
// invert the horizontal orbital displacement and apply Snell's law.
uniform vec4 uWindow;
uniform vec4 uDatum;
uniform sampler2D tCelestial;

vec2 shortWaves(vec2 p,mat2 mid,mat2 tiny,float foot,out float slopeVariance,out float air) {
  float level=max(.0,log2(foot*128./uPeriod.y));
  vec2 b=spectralUV(mid*p,uPeriod.y),c=spectralUV(tiny*p,uPeriod.z);
  vec2 slope=textureLod(tSlope,b,level).zw*mid;
  float lod=max(.0,log2(foot*128./uPeriod.z)-.17);
  vec4 detail=textureLod(tFroth,c,lod);
  slopeVariance=max(.0,detail.w-dot(detail.xy,detail.xy));
  air=.643*textureLod(tSea,b,level).w+.369*detail.z;
  return slope+detail.xy*tiny;
}
void boundary(vec3 D,float depth,out vec3 point,out vec3 N,out float sigma,out float brash){
  vec2 c=uEye.xz-uDatum.xy,travel=D.xz/max(.022,D.y);
  vec2 offset=travel*depth;
  vec2 p=c+offset;
  mat2 mid=oceanBasis(uTwist.xy),tiny=oceanBasis(uTwist.zw);
  vec3 swell;vec2 tilt;
  groundSwell(p,swell,tilt);
  offset+=travel*swell.y-swell.xz;
  vec2 a=p;
  float h=0.;
  float length0=depth/D.y;
  float foot=max(.0001,length0*2.12*uLens.x/uScreen.y);
  vec2 slope=tilt;
  if(uWaving>.5){
    for(int j=0;j<3;j++){
      vec4 l=textureLod(tSwell,spectralUV(a,uPeriod.x),0.);
      vec4 m=textureLod(tSea,spectralUV(mid*a,uPeriod.y),max(0.,log2(128.*foot/uPeriod.y)));
      vec2 q=travel*(l.y+m.y)-(l.xz+m.xz*mid);
      a=c+offset+q;
      h=l.y+m.y;
    }
    slope+=textureLod(tSlope,spectralUV(a,uPeriod.x),0.).xy;
    slope+=shortWaves(a,mid,tiny,foot,sigma,brash);
  }else{
    slope+=(n4(p*vec2(3.798,5.617)-vec2(.33,.141)*uClock).bg-.5)*.153;
    sigma=.001; brash=.03;
  }
  vec2 splash;
  float ring=rippleSurface(a,splash);
  slope+=splash;
  slope*=uWindow.z;
  point=uEye+D*max(.01,(depth+h+swell.y+ring)/D.y);
  N=normalize(vec3(-slope.x,1.,-slope.y));
}
vec3 nocturne(vec3 D,vec3 p,vec3 N,float dist,float sigma,float froth){
  float cosIn=sat(dot(D,N));
  float variance=sat(sqrt(max(0.,sigma)));
  float cone=.009+.334*variance;
  float crit=mask(.661-cone,.661+cone,cosIn);
  vec3 R=reflect(D,N);
  vec3 T=refract(D,-N,1.333);
  vec3 noon=refract(uSun,-UP,1.333);
  float lambert=sat(T.y);
  float mu=sat(dot(T,noon));
  float gleam=sat(dot(D,uSun));
  float cosOut=sqrt(max(0.,1.-1.77689*(1.-cosIn*cosIn)));
  float rP=(cosIn-1.333*cosOut)/max(.0001,cosIn+1.333*cosOut);
  float rS=(1.333*cosIn-cosOut)/max(.0001,1.333*cosIn+cosOut);
  float F=.5*(rP*rP+rS*rS);
  float rough=.017+.56*variance;
  float c=textureLod(uCaustic,p.xz*.068+.136,1.7).r;
  vec3 reflected=underSky(R)*(.78+.39*c)+uHorizon*.107;
  vec3 amb=textureLod(uCloudNoise,vec3(T.xz*vec2(.91,1.13)+vec2(1.31,.57),lambert*.393+uClock*.008),1.22).rgb;
  float clouds=mask(.14,.77,.72*amb.r+.28*amb.b);
  vec3 zenith=mix(vec3(.007,.043,.077),vec3(.0024,.021,.036),lambert);
  vec3 cloud=uVeil*(.17+.174*pow(mu,7.))*(.42+.58*lambert);
  vec3 sky=mix(zenith,cloud,clouds)*uWindow.x;
  float leading=pow(mu,22.);
  float ring=2.-2.*mu;
  float radius=uWindow.w;
  float halo=exp(-sqrt(ring)*4.24);
  float silver=mask(radius+rough,radius-rough,sqrt(ring));
  float coat=pow(mu,167.);
  float coronal=pow(mu,72.);
  vec3 light=mix(uKey,vec3(.45,.814,1.),.266);
  vec3 sheen=light*((.097*leading+.134*halo+.136*coronal)*(.17+.54*c)+
    (.192+1.39*c)*(silver*1.186+.17*coat));
  sky+=sheen*uWindow.y*(1.-.496*clouds);
  if(uDatum.z>.001&&crit>.0001){
    vec3 transmitted=length(T)<.01?vec3(D.x,.001,D.z):T;
    transmitted.y=max(.0001,transmitted.y);
    transmitted=normalize(transmitted);
    float grazing=mask(.81,.663,cosIn);
    float level=clamp(.071+3.14*variance+.694*grazing+log2(1.+.024*dist),.0,4.4);
    vec3 actual=textureLod(tCelestial,skyUV(transmitted),level).rgb;
    vec3 outside=actual*(vec3(.762,1.17,1.42)+uDatum.w*vec3(.806,.221,.068));
    float scatter=.149+.851*mask(.1,.871,crit);
    vec3 daytime=outside*uWindow.x*scatter;
    // The long red paths have been attenuated by the water. Only the
    // brightest parts of the solar rim can still carry warm light this deep.
    float caustic=sat(.121+.631*c);
    vec3 arc=vec3(1.,.423,.191)*max(.0,actual.r-.217*actual.b);
    vec3 core=vec3(1.,.283,.101)*(.68*coronal+.51*leading+.186*halo+3.357*silver);
    daytime+=uDatum.w*(arc*3.03+core*(.29+caustic)*3.613);
    daytime+=sheen*uWindow.y*(.167+.452*clouds);
    sky=mix(sky,daytime,uDatum.z);
  }
  float forward=pow(gleam,9.);
  vec3 col=mix(reflected,sky,(1.-F)*crit);
  float white=mask(.237,.654,froth+.11*c);
  vec3 foam=(uKey*.116+uVeil*.641)*(.137+forward*.773);
  col+=foam*white*(.135+.865*crit);
  vec3 toLight=uEmber.xyz-p;
  float s=max(.0001,length(toLight));
  float glint=sat(dot(R,toLight/s));
  float rad=uEmber.w/max(s,.001);
  float k=1.-F*crit;
  float broad=exp(-max(0.,2.-2.*glint)/(.0024+sq(rad)+sigma));
  float spot=exp(-max(0.,2.-2.*glint)/(.00037+sq(rad)+sigma*.22));
  col+=GOLD*(broad*.724+spot*1.63)*uPower*mix(1.,.34,k)*mask(31.,1.3,s);
  vec3 tr=exp(-uExtinction*dist*1.197);
  return tr*max(col,vec3(0.))+(1.-tr)*underSky(D);
}
void main(){
  vec3 D=ray(vUv);
  vec3 water=underSky(D);
  float depth=max(0.,uSurface-uEye.y);
  if(D.y>.047){
    vec3 surface,N;float sigma,foam;
    boundary(D,depth,surface,N,sigma,foam);
    vec3 c=nocturne(D,surface,N,distance(surface,uEye),sigma,foam);
    water=mix(water,c,mask(.047,.328,D.y));
  }
  color=vec4(water,1.);
}
