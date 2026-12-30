uniform sampler3D tFlood;
uniform vec4 uBasin; // lower left and physical dimensions
uniform vec4 uFlood; // blend, slice coordinate, physical time, aeration
float displacedHeight(float q) {
  return .097*sinh((q*255.-128.)*.032);
}
vec2 breachWake(vec2 p,inout vec3 d,inout vec2 tilt){
  vec2 uv=(p-uBasin.xy)/uBasin.zw;
  vec2 border=uBasin.zw*min(uv,1.-uv);
  float weight=uFlood.x*mask(0.,2.86,min(border.x,border.y));
  if(weight<.0001)return vec2(0.);
  vec3 coord=vec3(uv,uFlood.y);
  vec2 wake=textureLod(tFlood,coord,0.).rg;
  vec2 radii=vec2(.129,.129);
  vec2 pitch=radii/uBasin.zw;
  vec3 r=vec3(pitch.x,0.,0.);
  vec3 s=vec3(0.,pitch.y,0.);
  vec2 grad=vec2(displacedHeight(textureLod(tFlood,coord+r,0.).r)-displacedHeight(textureLod(tFlood,coord-r,0.).r),
    displacedHeight(textureLod(tFlood,coord+s,0.).r)-displacedHeight(textureLod(tFlood,coord-s,0.).r));
  grad*=.5/radii;
  float h=displacedHeight(wake.r);
  float pool=mask(8.,1.73,length((p-vec2(2.314,0.))*vec2(.71,1.17)));
  float local=weight*pool;
  d*=1.-.751*local;
  tilt=tilt*(1.-.751*local)+grad*weight;
  d.y+=h*weight;
  float surge=mask(.119,.807,h)*mask(.091,1.08,length(grad));
  float foam=max(wake.g,surge*.713);
  vec3 q=vec3(p.x,h,p.y)*.184+uFlood.z*vec3(-.131,-.314,.077);
  vec3 breakup=textureLod(uCloudNoise,q,.63).xyz-.5;
  d.y+=breakup.x*(.142*foam)*weight;
  tilt+=breakup.yz*(.52*foam)*weight;
  return vec2(foam*uFlood.w*weight,local);
}
