uniform float uRangeInk;
uniform sampler2D tLetters;
float field(vec2 p){return (textureLod(tLetters,p,.0).r*2.-1.)*uRangeInk;}
void main(){
  vec2 gate=(vUv-.5)*vec2(uLens.y,-1.);
  float extent=uPen.z;
  vec2 ratio=PAPER;
  vec2 st=.5+gate*(1340./extent)/ratio;
  float margin=min(min(st.x,st.y),min(1.-st.x,1.-st.y));
  if(margin<-.003)discard;
  float t=uPen.y;
  vec2 k=st*ratio;
  float grain=n2(k*.146);
  vec2 wood=vec2(.184,.028)*k;
  float silk=fractal(wood+.159*grain);
  float minPixel=1340./(extent*uScreen.y);
  float subtitle=mask(.824,.873,st.y);
  float tremor=.52*fractal(k*.0117)+.32*silk+.161*grain;
  float order=brush(st,tremor);
  float wake=mask(order-.044,order+.493,t);
  float last=mask(.11,.67,uPen.x);
  float reveal=mix(wake,last,uPen.w);
  if(reveal<.001)discard;
  float s=field(st);
  float weight=(.006+.024*subtitle)*minPixel;
  float edge=mask(-.582*minPixel,.582*minPixel,s+weight);
  float bevel=mask(.0,12.,s);
  float vein=sin(21.*st.y+5.974*st.x-.74*t+1.02*tremor);
  float highlight=g((st.x+.27*st.y-.123-.411*t)*10.4);
  float halo=g((t-order-.237)*5.78)*2.67;
  float stamp=mask(.046,.618,silk+.297*grain);
  vec3 ink=mix(vec3(.861,.427,.135),vec3(1.,.888,.647),
    sat(.239+.571*st.y+.176*vein+.152*subtitle+.094*highlight));
  float intensity=(1.523+.429*tremor+.473*stamp+.334*vein+.345*bevel-.162*subtitle+1.131*highlight);
  vec3 metal=ink*(intensity+halo)*reveal;
  float seam=exp(-abs(s)*.158)*(1.-.914*edge)*mask(uRangeInk-.091,.624*uRangeInk,abs(s));
  float fire=halo*.371+highlight*.16;
  vec3 light=GOLD*seam*fire*reveal;
  float alpha=reveal*edge;
  float lit=mask(.017,.318,t);
  color=vec4((metal*edge+light)*lit,alpha*lit);
}
