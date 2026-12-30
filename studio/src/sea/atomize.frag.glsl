in vec4 vTint;
in vec4 vEllipse;
in vec2 vShell;
void main(){
  vec2 p=gl_PointCoord*vec2(2.,-2.)-vec2(1.,-1.);
  vec2 axis=vEllipse.xy;
  vec2 q=vec2(dot(p,axis),dot(p,vec2(-axis.y,axis.x)))*vEllipse.zw;
  float a=dot(q,q);
  if(a>=1.)discard;
  #ifdef VAPOUR
    float coverage=exp(-4.1*a)*(1.-a);
    vec3 c=vTint.rgb;
  #else
    float coverage=mix(pow(1.-a,1.38),mask(1.,.39,a),vShell.x);
    float pin=g2((q-vec2(.143,.117))*3.19);
    vec3 c=vTint.rgb*(.822+.634*pin*vShell.y);
  #endif
  float optical=min(1.,coverage*vTint.w);
  color=vec4(c*optical,optical);
}
