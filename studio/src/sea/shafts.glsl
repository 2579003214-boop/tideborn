uniform sampler2D tDepth;
uniform vec2 uPassSize;
uniform float uRange;

void main(){
  float z=linearDepth(texture(tDepth,vUv).r);
  vec3 D=ray(vUv);
  float extent=min(uRange,z/max(.15,-dot(uBasis[2],D)));
  float depth=max(0.,uSurface-uEye.y);
  if(D.y>0.)extent=min(extent,depth/D.y);
  float mu=dot(D,uSun);
  vec3 sigma=uExtinction;
  vec3 light=uVeil*(.067*henyey(mu,.65)+.107+.26*max(0.,D.y));
  vec3 direct=vec3(.672,.271,.083)*uDawn*(.018*henyey(mu,.815)+.064*pow(sat(mu),8.));
  float skip=blue(gl_FragCoord.xy);
  vec3 L=vec3(0.);
  int steps=uQuality<.54?11:(uQuality<1.02?18:26);
  float stepSize=extent/float(steps);
  const mat2 twist=mat2(.92,.392,-.392,.92);
  for(int n=0;n<26;n++){
    if(n>=steps)break;
    float x=stepSize*(float(n)+.01+.98*fract(skip+float(n)*.411353));
    vec3 p=uEye+D*x;
    vec2 at=seaProject(p);
    vec2 uv=at*.069+vec2(.133,.16);
    float s=uClock*.047;
    vec2 k=at*vec2(.123,.087);
    float m=n4(twist*k+vec2(s,-s*.57)).b;
    vec2 ripple=n4(k*.44-s*.35).rg;
    float cloud=mask(.21,.90,.41*ripple.x+.59*m);
    vec2 rayPos=uv+.038*(ripple-.5);
    float beam=textureLod(uCaustic,rayPos,2.75).r;
    float fine=textureLod(uCaustic,rot2*(uv*.584)+.249,1.87).r;
    float pattern=cloud*(.125+.71*beam+.38*fine);
    if(uEnvironment.w>1.001){
      float apertures=textureLod(uCaustic,uv*.829+.137,1.09).r;
      float fissure=textureLod(uCaustic,rot2*(uv*1.014)+.137,1.29).r;
      float gleam=mask(.177,.796,.61*apertures+.39*fissure);
      float ice=(.033+.141*cloud+.18*fine+.393*gleam+1.181*gleam*gleam)*(.18+.82*cloud);
      pattern=mix(pattern,ice,sat(uEnvironment.w-1.));
    }
    float shadow=shadowAt(p,.00067);
    if(uRift.z>.001){
      float shaft=crevasse(p);
      float carve=1.-.58*mask(.394,.746,m);
      float core=.56+.37*beam+.57*fine+.433*pattern;
      pattern=mix(pattern,(.028+.91*shaft)*(.31+1.64*carve)*core,sat(uRift.z));
      pattern*=1.+.68*max(.0,uRift.z-1.);
    }
    vec3 absorption=exp(-sigma*x);
    float water=exp(-.038*max(0.,uSurface-p.y));
    vec3 beamColor=light;
    if(uDawn>.001){
      float openWater=mask(.312,.848,.46*beam+.54*fine);
      float lobe=mask(.162,.673,cloud)*(.061+openWater*openWater*2.84);
      beamColor+=direct*lobe;
    }
    L+=beamColor*absorption*water*shadow*pattern*stepSize*.40;
  }
  // Analytic integral of the point source along the ray. It must remain
  // visible between the more widely spaced volume samples.
  if(uPower>0.){
    vec3 q=uEmber.xyz-uEye;
    float k=dot(q,D);
    float b=sqrt(dot(q-k*D,q-k*D)+max(.000009,uEmber.w*uEmber.w));
    float integral=(atan((extent-k)/b)+atan(k/b))/b;
    vec3 transmission=exp(-sigma*clamp(k,0.,extent));
    L+=GOLD*transmission*(.015*uPower*integral);
  }
  color=vec4(max(L*uEnvironment.y,vec3(0)),min(1.,z/uRange));
}
