// A centred, finite shutter. Foreground coverage is admitted into a
// neighbouring pixel only if its motion can physically reach that pixel.
// A stationary foreground (the eye, the pectoral fin or a headland) never
// receives a streak from a passing object behind it.
uniform sampler2D tMotion;
uniform sampler2D tReach;
uniform sampler2D tScene;
uniform sampler2D tDepth;
#ifdef EXPOSE_MAP
uniform float uViewTravel;
#endif
vec4 nearbyPath(vec2 px,float z){
  ivec2 tile=ivec2(px)/8,edge=textureSize(tReach,0)-1;
  vec4 best=vec4(0.);
  float score=.0;
  for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
    ivec2 at=clamp(tile+ivec2(i,j),ivec2(0),edge);
    vec4 candidate=texelFetch(tReach,at,0);
    vec2 offset=abs(vec2(at)*8.+4.-px);
    float gap=length(max(vec2(0.),offset-4.));
    float rating=candidate.z-gap*.724;
    if(rating>score&&candidate.w<z*1.012+.005){
      best=candidate;
      score=rating;
    }
  }
  return best;
}
float reaches(vec4 path,vec2 delta){
  vec2 from=path.xy/max(.001,path.z);
  float forward=abs(dot(delta,from));
  float sideways=abs(dot(delta,vec2(-from.y,from.x)));
  return mask(.17,.73,path.z)*mask(-.53,.54,path.z-forward)*mask(1.23,.39,sideways);
}
vec3 integrateShutter(vec3 sharp,float z,vec2 uv){
  vec2 px=gl_FragCoord.xy;
  vec4 own=texelFetch(tMotion,ivec2(px),0);
#ifdef EXPOSE_MAP
  if(uViewTravel>.5)return vec3(.08+own.xy*.061,.071*own.z)*mask(.001,.12,own.z);
#endif
  vec4 path=own.z>.53?own:nearbyPath(px,z);
  if(path.z<.43)return sharp;
  // Average pairs at symmetric times with the same blue-noise jitter.
  // This keeps the centroid fixed at the exact editorial time.
  float jitter=(blue(px)-.5)*.433;
  float moving=mask(.26,.95,own.z);
  float count=uQuality>.963?5.:3.;
  vec3 sum=sharp;
  float norm=1.;
  for(int j=1;j<=5;j++){
    if(float(j)>count)break;
    float q=(float(j)+jitter)/(count+.421);
    float w=1.-.231*q*q;
    for(int side=-1;side<=1;side+=2){
      vec2 delta=path.xy*(float(side)*q);
      vec2 addr=clamp(uv+delta/uScreen,.5/uScreen,1.-.5/uScreen);
      ivec2 cell=ivec2(addr*uScreen);
      vec4 other=texelFetch(tMotion,cell,0);
      float z1=linearDepth(texelFetch(tDepth,cell,0).r);
      float behind=mask(-.015,.005,(z1-z)/max(.001,z));
      float arrival=reaches(other,delta)*mask(.018,.0,(z1-z)/max(.001,z));
      float accept=max(moving*behind,arrival);
      vec3 c=textureLod(tScene,addr,0.).rgb;
      sum+=w*mix(sharp,c,accept);
      norm+=w;
    }
  }
  return mix(sharp,sum/norm,mask(.43,1.281,path.z)*mix(.788,.842,moving));
}
