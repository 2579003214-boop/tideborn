// Independent periodic volumes span five orders of apparent area. Tiling
// boundaries are masked in camera space, positions advect in world space.
in vec4 spark;
in vec4 mote;
uniform vec4 uTide;
uniform vec4 uCurrent;
uniform vec4 uDust;
uniform vec4 uFlakes;
uniform float uLayerWeight;
uniform float uNearMote;
out vec2 vSprite;
out vec3 vRadiance;
out vec3 vBlur;
out vec3 vShape;

void main(){
  vSprite=2.*uv-1.;
  float s=uTide.x;
  float layer=spark.w<.066?.148:(spark.w<.372?.45:1.);
  float diameter=98.*s*layer;
  vec3 seed=(spark.xyz-.5)*diameter;
  float t=uClock*uTide.w;
  float size=mix(.042,1.,pow(mote.x,3.9));
  float time=t*(.33+mote.w*.19);
  vec3 base=seed/s+vec3(21.,7.,-.17)*spark.w;
  vec3 curl=sin(vec3(base.y*.73+.91,base.z*.29,base.x*.87)+time*vec3(.77,.339,-.67));
  vec3 bend=cos(.58*base.zxy+vec3(4.81,.33,-2.36)+time*.712);
  vec3 off=vec3(.109*t,-.049*t*uCurrent.w,.067*t);
  off+=.591*curl+.263*cross(bend,curl)+.074*bend;
  off.y-=size*.061*t;
  vec3 initial=seed+off*s+uCurrent.xyz;
  vec3 rel=fract((initial-uEye)/diameter+.5)-.5;
  float edge=max3(abs(rel));
  vec3 p=uEye+rel*diameter;
  vec4 clip=uVP*vec4(p,1.);
  float z=clip.w;
  float a=uLayerWeight*mask(.492,.394,edge)*mask(.41*s+uNearMote,1.65*s+uNearMote,z);
  if(a<=0.||abs(clip.x)>1.16*z||abs(clip.y)>1.25*z||p.y>uSurface+.066*s){
    gl_Position=vec4(3.,3.,3.,1.);
    vRadiance=vec3(0.);vBlur=vec3(0.);vShape=vec3(0.);
    return;
  }
  float len=length(p-uEye);
  vec3 sight=(p-uEye)/len;
  float px=.5*uScreen.y/(uLens.x*z);
  float focus=abs(coc(z))*uScreen.y*uDust.y;
  float width=.0124*s*(.21+.892*size)*(.44+.85*sqrt(layer))*uDust.x;
  float drum=width*px;
  float sparkle=.5+.5*sin(6.283*spark.z+14.79*mote.y+t*(.29+2.1*mote.w));
  float rot=16.41*spark.x+4.*mote.w+t*(.16+.52*mote.y);
  vec2 tangent=vec2(cos(rot),sin(rot));
  float speed=.029*s;
  vec3 vel=speed*curl+uFlakes.xyz;
  vec3 v=(vel-uBasis[2]*dot(vel,uBasis[2]));
  vec2 motion=vec2(dot(v,uBasis[0]),dot(v,uBasis[1]))*px*(.0104*uDust.w);
  float stretch=min(21.,length(motion));
  float bokeh=sqrt(drum*drum+focus*focus);
  float support=max(1.23,1.38*bokeh+1.);
  float energy=pow(min(1.,(drum+.09)/(.635*support)),1.46);
  energy*=support/(support+.82*stretch);
  float turning=mask(.12,1.6,stretch);
  tangent=normalize(mix(tangent,sign(dot(motion,tangent))*motion/(.00001+stretch),turning)+vec2(.0001));
  float elongate=1.+(.73+.42*spark.z)*mote.z*mask(1.3,.24,focus/(.37+drum));
  vec2 billboard=tangent*vSprite.x*(support*elongate+.72*stretch)+
    vec2(-tangent.y,tangent.x)*vSprite.y*support;
  clip.xy+=2.*billboard*clip.w/uScreen;
  gl_Position=clip;
  float motes=n3((p-uCurrent.xyz)/s*vec3(.24,.91,.32)+vec3(-t*.042,t*.081,0.));
  float clump=mix(1.,.13+1.85*mask(.25,.78,motes),uDust.z);
  float dark=mask(.21,.011,mote.y);
  float bright=mask(.31,.991,mote.y);
  float warm=mask(1.-uTide.z,1.-uTide.z*.33+.0001,mote.z);
  float e=exp(-.038*max(0.,uSurface-p.y)/max(.1,s));
  float caustic=textureLod(uCaustic,(p.xz+uSun.xz*(uSurface-p.y)/max(.04,uSun.y))*.069+.136,1.6).r;
  float shed=.05+.39*size+(.33+spark.w*.56)*(1.+caustic*1.23)*e;
  float forward=pow(sat(dot(uSun,sight)),7.);
  float glint=(.33+sparkle*.71+uFlakes.w*2.3*p5(sparkle)*bright);
  vec3 blueDust=mix(vec3(.104,.458,.731),vec3(.684,.984,1.),mote.z*.73+forward*.22);
  vec3 pollen=mix(blueDust,vec3(1.,.563,.142),warm);
  vec3 lit=uTide.y*shed*pollen*glint*(.055+.16*bright+.211*size+.56*bright*size);
  vec3 local=p-uEmber.xyz;
  float lamp=clamp(uPower/(dot(local,local)+.33*sq(uEmber.w)+.00001),0.,5.);
  lit+=(.309+1.32*size)*GOLD*lamp;
  float alpha=dark*.27+size*.102+shed*.022;
  vRadiance=lit*exp(-uExtinction*len)*a*energy*clump*(1.-dark*.88);
  vBlur=vec3(mask(.2,1.8,focus/(.32+drum)),a*energy*alpha*clump,mask(.234,1.3,drum));
  vShape=vec3(mote.x,mote.y,spark.x);
}
