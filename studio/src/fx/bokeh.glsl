// Defocus on a resampled image. Signed CoC is stored in alpha. We handle
// foreground and background at different weights, so the near field can
// expand into the background without dragging the sky over a focused edge.
uniform sampler2D tImage;
uniform vec2 uPassSize;
uniform int uTaps;

void main(){
  vec2 px=1./uScreen;
  vec2 ellipse=vec2(uScreen.y/uScreen.x,1.)*vec2(1.,1.062);
  float maxCircle=uFocus.z;
  vec4 center=textureLod(tImage,vUv,.0);
  float rc=(center.a*2.-1.)*maxCircle;
  float envelope=abs(rc);
  vec2 unitDisk=vec2(0.,1.);
  vec2 sc=vec2(.707107,.707107);
  // A sparse gather first expands foreground discs.
  for(int k=0;k<8;k++){
    vec2 coord=vUv+unitDisk*maxCircle*ellipse*.71;
    float a=(textureLod(tImage,coord,.0).a*2.-1.)*maxCircle;
    envelope=max(envelope,-a);
    unitDisk=mat2(sc.x,sc.y,-sc.y,sc.x)*unitDisk;
  }
  if(envelope*uScreen.y<=1.065){color=vec4(center.rgb,0.);return;}
  float angle=blue(gl_FragCoord.xy)*TAU;
  vec2 disk=vec2(cos(angle),sin(angle));
  float pixel=1./uScreen.y;
  float diameter=envelope*uScreen.y;
  float footprint=clamp(log2(1.68*diameter/sqrt(float(uTaps))),.0,4.);
  float centerLod=min(footprint,log2(max(1.,abs(rc)*uScreen.y*.26)));
  vec3 mid=textureLod(tImage,vUv,centerLod).rgb;
  float nearW=0.,farW=1.,sum=0.;
  vec3 nearC=vec3(0.),farC=mid;
  for(int i=0;i<49;i++){
    if(i>=uTaps)break;
    float r=sqrt((float(i)+.31)/float(uTaps))*envelope;
    vec2 p=vUv+disk*ellipse*r;
    disk=mat2(-.73736888,.67549029,-.67549029,-.73736888)*disk;
    float soften=1.-.46*mask(.81,1.,r/envelope);
    vec4 s=textureLod(tImage,p,footprint*soften);
    float rs=(2.*s.a-1.)*maxCircle;
    float ratio=clamp(luminance(s.rgb)*.531,.0,2.);
    float edge=pixel*exp2(max(.0,footprint-.816));
    float near=mask(-edge,edge,-rs-r);
    float far=mask(-edge,edge,min(abs(rc),max(rs,0.)+pixel)-r);
    float softness=1.+ratio;
    nearC+=s.rgb*(near*softness);nearW+=near*softness;
    farC+=s.rgb*(far*softness);farW+=far*softness;
    sum+=near;
  }
  float foreground=sat((sum/float(uTaps))*1.43);
  vec3 c=mix(farC/max(.0001,farW),nearC/max(.0001,nearW),foreground);
  color=vec4(c,max(foreground,mask(.68,2.48,abs(rc)*uScreen.y)));
}
