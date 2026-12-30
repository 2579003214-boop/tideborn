void main(){
  float t=uv.x;
  vAge=t;
  vUv=vec2(uv.x,2.*uv.y-1.);
  float size=mix(.047,.152,spice.w);
  vec3 p=cord(t,root,0.);
  vec4 proj=uVP*vec4(p,1.);
  vec3 ahead=cord(t+.005,root,0.);
  vec3 before=cord(t-.005,root,0.);
  vec3 tangent=ahead-before;
  vec3 ortho=cross(tangent,p-uEye);
  vec2 axis=vec2(dot(uBasis[0],ortho),dot(uBasis[1],ortho));
  axis=normalize(axis+vec2(.000000001));
  float px=uScreen.y/(uLens.x*2.*max(.01,proj.w));
  float radius=history(0,t).w;
  float w=radius*size*px*(1.-.57*t);
  float focus=abs(coc(proj.w))*uScreen.y*.37;
  float fat=max(1.04,sqrt(focus*focus+sq(w)));
  float alpha=min(1.,(w+.041)/fat);
  proj.xy+=axis*(fat*2.2*vUv.y)*proj.w/uScreen;
  gl_Position=proj;
  float noise=n2(vec2(t*8.76-uClock*2.73,spice.y*42.1));
  float shimmer=.123+.82*noise+.18*sin(t*16.47+root.z*33.-uClock*5.03);
  float grad=feather(t)*pow(max(.001,1.-t),.51);
  vDelight=tint(.32+.36*spice.w)*exp(-uExtinction*length(p-uEye))*
    (uBrush.x*shimmer*grad*alpha)*(.26+.74*root.w);
}
