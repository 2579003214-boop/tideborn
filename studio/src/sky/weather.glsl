uniform float uTelephoto;
uniform highp sampler3D tClearance;
// The water texture is sampled in local tangent coordinates, height last.
// Its source was a three-dimensional moisture and pressure calculation.
vec3 humidCoordinate(vec3 p) {
  float y=(p.y+curvature(p)-uCloudScale.x)/uCloudScale.y;
  vec2 wind=vec2(-.00213,.000783)*(uClock*uWind.z)*(.57+.79*y);
  vec2 shift=uWind.xy+uEye.xz/uCloudScale.w;
  vec2 st=p.xz+wind+shift;
  st+=vec2(.047,-.036)*(y-.5);
  return vec3(st,y);
}
float condensate(vec3 q,float mip){
  return textureLod(uWaterContent,q,mip).x;
}
float clouds(vec3 p,float mip){
  vec3 q=humidCoordinate(p);
  vec3 swirl=q*vec3(3.27,3.27,1.27)+vec3(-.0036,.0061,.0074)*uClock;
  vec3 warp=textureLod(uCloudNoise,swirl,mip*.87).rgb-.5;
  float e=uWind.w;
  q+=(warp*vec3(.029,.029,.057))*e;
  float core=condensate(q,max(0.,mip-.08));
  if(core<.012)return 0.;
  vec3 fine=q*vec3(11.63,11.63,3.56)+.236*warp+vec3(.01,-.009,.0051)*uClock;
  vec4 fracturing=textureLod(uCloudNoise,fine,max(0.,mip+.47));
  float erosion=(.53-fracturing.g)*.316+(.47-fracturing.r)*.21+(.39-fracturing.b)*.104;
  if(uTelephoto>.5){
    vec3 puffs=fine*3.083+fracturing.gba*.249+vec3(.029,-.033,.021)*uClock;
    vec4 detail=textureLod(uCloudNoise,puffs,mip+.573);
    erosion+=(.476-detail.a)*.117+(.515-detail.b)*.061;
  }
  float edges=mask(.75,.12,core);
  float confetti=mask(.0,.046,core);
  float density=max(0.,core-uCloud.y-erosion*e*edges*confetti);
  return min(1.,density*1.61)*mask(.173,.25,q.z)*mask(.94,.816,q.z);
}
float thickness(vec3 p,float stepLength){
  vec3 L=normalize(vec3(uSun.x,max(.18,uSun.y),uSun.z));
  float span=.0054+.194*stepLength;
  vec3 point=p;
  float depth=.0;
  for(int i=0;i<5;i++){
    float level=float(i);
    point+=span*L;
    vec3 q=humidCoordinate(point);
    float d=max(0.,condensate(q,level*.74+.29)-uCloud.y*.69);
    depth+=span*d;
    span*=1.93;
  }
  return depth*(uCloud.x*uCloud.z*142.);
}
vec3 scatterCloud(vec3 p,float water,float h,float stepLength,float through,float cosTheta){
  float optical=thickness(p,stepLength);
  float broad=forwardLobe(cosTheta,.42);
  float silver=forwardLobe(cosTheta,.785);
  float retro=forwardLobe(cosTheta,-.33);
  float height=mask(.28,.78,h);
  float ambient=exp(-water*.576);
  float peripheral=mask(.84,.071,water);
  float power=.24+.24*broad+.047*silver+.069*retro;
  float powder=1.-exp(-water*4.12);
  float wrap=mix(.94,.44+.85*powder,mask(.74,-.26,cosTheta));
  float forward=power*exp(-optical)*wrap;
  forward+=(.196+.142*broad)*exp(-.273*optical);
  forward+=(.074+.041*broad)*exp(-.073*optical);
  vec3 fill=mix(uCloudBase,uCloudTop,height)*(.52+.48*ambient);
  fill+=uCloudTop*.111*exp(-.381*optical);
  vec3 color=uCloudKey*forward*(.36+.64*mask(.24,.66,h))+fill;
  return color*uCloud.w;
}
void main(){
  vec3 D=uTelephoto>.5?ray(vUv):skyRay(vUv);
  if(uTelephoto>.5)D.y=abs(D.y);
  float y0=uEye.y/uCloudScale.w;
  float h0=uCloudScale.x+uCloudScale.y*.26;
  float h1=uCloudScale.x+uCloudScale.y*.90;
  float near=intercept(h0,y0,D.y);
  float far=min(4.314,intercept(h1,y0,D.y));
  float through=1.;
  vec3 light=vec3(0.);
  float span=max(.0,far-near);
  int cap=uQuality<.51?24:uQuality<.85?38:uQuality<1.07?57:84;
  if(uTelephoto>.5)cap=uQuality<.72?48:uQuality<.93?63:uQuality<1.11?81:104;
  // Keep the moisture field and its shadow footprint at the art-directed
  // scale, independently of the quadrature order along the ray.
  float footprint=span/float(cap);
  int steps=uTelephoto>.5?(uQuality<.72?60:uQuality<.93?85:uQuality<1.11?121:156):cap;
  float phase=blue(gl_FragCoord.xy);
  float ds=span/float(steps);
  float mu=dot(D,uSun);
  float opl=uCloud.x*164.;
  float lod=clamp(log2(max(.001,footprint*184.))*.826,.0,2.84);
  // Distances are conservative L-infinity bounds in source voxel units.
  // Account for coordinate displacement, for both mip levels addressed
  // by a linear fetch and for the curved shear along the ray.
  float guard=.501*uWind.w*max(.029*256.,.057*96.)+
    1.5*exp2(ceil(max(0.,lod-.08)))-.46;
  float rise=(abs(D.y)+2.*uCloudScale.z*far*dot(D.xz,D.xz))/uCloudScale.y;
  vec2 shear=abs(vec2(.047,-.036)+vec2(-.00213,.000783)*uClock*uWind.z*.79);
  vec2 shift=(abs(D.xz)+rise*shear)*256.;
  float speed=ds*max(rise*96.,max(shift.x,shift.y))+.0001;
  int nextProbe=0;
  for(int i=0;i<156;i++) {
    if(i>=steps||through<.008||span<.0001)break;
    if(i>=nextProbe){
      vec3 location=humidCoordinate(D*(near+float(i)*ds)+vec3(.0,y0,.0));
      float gap=textureLod(tClearance,location,0.).x*255.-guard;
      nextProbe=i+2;
      if(gap>speed){
        int run=int(gap/speed);
        i+=run-1;nextProbe=i+1;continue;
      }
    }
    // Cover the entire stratum. Leaving unsampled intervals between
    // marching planes introduces visible bands on long grazing rays.
    float jitter=fract(phase+.381966*float(i));
    float t=near+(float(i)+jitter)*ds;
    vec3 p=D*t+vec3(.0,y0,.0);
    float density=clouds(p,lod);
    if(density<.0014)continue;
    float h=(p.y+curvature(p)-uCloudScale.x)/uCloudScale.y;
    vec3 c=scatterCloud(p,density,h,footprint,through,mu);
    float fog=1.-exp(-max(.0,t-.114)*.441);
    c=mix(c,uHazeSky,fog);
    float opacity=1.-exp(-ds*opl*density);
    light+=max(c,vec3(0.))*through*opacity;
    through*=1.-opacity;
  }
  float end=mask(basePitch+.014,.017,D.y);
  color=vec4(light*end,mix(1.,through,end));
}
