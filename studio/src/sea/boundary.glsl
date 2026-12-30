// Reduced coordinates after volume-preserving stretch and lateral lean.
// K = axial octupole, both azimuthal quadrupoles, mixed octupole.
// Used in both directions, from the eye into a bead and from a point
// inside the bead to the stationary exit on its exterior.
float brine(vec3 q,vec4 K,out vec3 grad){
  float x=q.x,y=q.y,z=q.z;
  float k=x*x-z*z;
  float m=2.*x*z;
  float p=y*(2.5*y*y-1.5);
  grad=2.*q-vec3(2.*(K.y*x+K.z*z+K.w*x*y),K.x*(7.5*y*y-1.5)+K.w*k,
                2.*(K.z*x-K.y*z-K.w*z*y));
  return dot(q,q)-1.-dot(K,vec4(p,k,m,y*k));
}
