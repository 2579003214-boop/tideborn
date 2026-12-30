void main(){
  float s=fract(root.w+uClock*uLoose.y*(.216+spice.w*.193));
  vec4 trail=root;
  trail.x=floor(root.x*13.)/13.;
  float t=s*s;
  vAge=t;
  vUv=2.*uv-1.;
  vec3 p=cord(t,trail,root.y*root.y*1.57);
  vec4 proj=uVP*vec4(p,1.);
  float px=uScreen.y/(uLens.x*2.*max(.01,proj.w));
  float radius=history(0,t).w;
  float speck=pow(spice.w,4.2);
  float w=radius*(.025+.083*speck)*px*mix(1.,.51,t)*uBrush.w;
  float focus=abs(coc(proj.w))*uScreen.y*.58;
  float surface=sqrt(focus*focus+sq(w));
  float fat=max(1.17,surface*1.35);
  proj.xy+=fat*vUv*vec2(1.,1.19)*2.*proj.w/uScreen;
  gl_Position=proj;
  float alpha=pow(min(1.,(w+.021)/(.736*fat)),1.32);
  float phase=TAU*spice.x+3.56*root.z;
  float shimmer=.158+1.52*p5(.5+.5*sin(phase+uClock*(3.+4.57*spice.y)));
  vec3 radiance=tint(.43+.56*spice.z);
  float weight=(.46+2.2*speck)*alpha*(.34+1.55*shimmer);
  vDelight=radiance*exp(-uExtinction*length(p-uEye))*(uBrush.y*weight*feather(t));
}
