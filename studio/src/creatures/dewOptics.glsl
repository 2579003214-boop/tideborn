uniform vec4 uRemembrance;
uniform vec4 uGem;
uniform vec4 uShape;
uniform vec2 uLean;

// Inverse Snell map. Minimize n |B-P| + |E-B| with B constrained to the
// exact oscillating free surface. The tangent Hessian includes both the
// curvature of the two rays and the curvature of the refracting boundary.
// The upper volume joins the wing well outside the visible swimmer.
vec3 exitFor(vec3 eye,vec3 p){
  float h=uRemembrance.y,s=sqrt(h);
  vec3 scale=vec3(s,1./h,s);
  mat3 change=mat3(vec3(s,0.,0.),vec3(-uLean.x,1.,-uLean.y)/h,vec3(0.,0.,s));
  mat3 back=transpose(change);
  vec3 b=normalize(eye*scale)/scale;
  const mat3 unit=mat3(1.);
  for(int k=0;k<5;k++){
    vec3 q=change*b,G;
    float f=brine(q,uShape,G);
    G=back*G;
    float r=inversesqrt(max(.00001,dot(G,G)));
    vec3 N=G*r,offset=-f*r*N;
    vec3 A=b-p,C=b-eye;
    float l=inversesqrt(dot(A,A)),j=inversesqrt(dot(C,C));
    float m=1.3366*l;
    vec3 d=A*m+C*j;
    A*=l;C*=j;
    float lambda=dot(N,d)*r;

    vec4 K=uShape;
    vec3 h0=vec3(1.-K.y-K.w*q.y,-K.w*q.x,-K.z);
    vec3 h1=vec3(h0.y,1.-7.5*K.x*q.y,K.w*q.z);
    vec3 h2=vec3(h0.z,h1.z,1.+K.y+K.w*q.y);
    mat3 H=(m+j)*unit-m*outerProduct(A,A)-j*outerProduct(C,C)
             -2.*lambda*back*mat3(h0,h1,h2)*change;
    vec3 X=normalize(cross(N,abs(N.y)<.78?vec3(0.,1.,0.):vec3(1.,0.,0.)));
    vec3 Y=cross(N,X);
    vec3 hx=H*X,hy=H*Y;
    float x=dot(hx,X),y=dot(hy,Y),z=dot(hx,Y);
    float damp=max(.0,.086+.5*(length(vec2(x-y,2.*z))-x-y));
    x+=damp;y+=damp;
    vec2 rhs=vec2(dot(X,d)+dot(offset,hx),dot(Y,d)+dot(offset,hy));
    vec2 tangent=mat2(-y,z,z,-x)*rhs/(x*y-z*z);
    vec3 step3=X*tangent.x+Y*tangent.y;
    b+=offset+step3*min(1.,.548*inversesqrt(max(1.e-12,dot(step3,step3))));
  }
  return b;
}
vec4 beadGate(vec3 b,vec3 p,vec3 eye){
  vec2 gate=(transpose(uBasis)*b).xy;
  return vec4(gate*.962,-dot(p,normalize(eye)),1.);
}
