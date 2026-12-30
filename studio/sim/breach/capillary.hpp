#pragma once
#include "projection.hpp"

// Distributed surface tension on a regularized marker fraction. The
// curvature stencil needs one extra ghost sample on each side. Pressure
// scratch fields are dead between classification and the next projection.
namespace sea{
inline void pad(const Lattice& g, Field& a){
  for(int k=1;k<=g.z;k++)for(int j=1;j<=g.y;j++){
    int n=g.index(0,j,k);
    a[n]=a[n+1];a[n+1+g.x]=a[n+g.x];
  }
  for(int k=1;k<=g.z;k++)for(int i=0;i<=g.x+1;i++){
    a[g.index(i,0,k)]=a[g.index(i,1,k)];
    a[g.index(i,1+g.y,k)]=a[g.index(i,g.y,k)];
  }
  for(int j=0;j<=g.y+1;j++)for(int i=0;i<=g.x+1;i++){
    a[g.index(i,j,0)]=a[g.index(i,j,1)];
    a[g.index(i,j,1+g.z)]=a[g.index(i,j,g.z)];
  }
}
inline void capillary(std::vector<Vec>& v,System& sys,const std::vector<unsigned char>& markers,float gamma,float dt){
  const auto& g=sys.g;
  if(!gamma)return;
  auto &f=sys.residual,&tmp=sys.direction,&d=sys.diagonal;
  // First average the colour function. Obstacle values are extrapolated
  // from a neutral wetting plane to remove the stair-step contact force.
  for(int k=1;k<=g.z;k++)for(int j=1;j<=g.y;j++){
    int n=g.index(1,j,k);
    const float base=unit(.5f-g.center(1,j,k).y*g.inv);
    for(int i=1;i<=g.x;i++,n++)f[n]=sys.phase[n]==BODY?base:unit(float(markers[n])*.125f);
  }
  for(int pass=0;pass<2;pass++)for(int a=0;a<3;a++){
    pad(g,f);
    int s=g.stride[a];
    for(int k=1;k<=g.z;k++)for(int j=1;j<=g.y;j++){
      int n=g.index(1,j,k);
      for(int i=1;i<=g.x;i++,n++)tmp[n]=f[n]*.5f+(f[n-s]+f[n+s])*.25f;
    }
    f.swap(tmp);
  }
  pad(g,f);
  Field *norm[3]={&sys.tmp,&sys.z,&sys.ap};
  for(int k=1;k<=g.z;k++)for(int j=1;j<=g.y;j++){
    int n=g.index(1,j,k);
    for(int i=1;i<=g.x;i++,n++){
      Vec dir;
      for(int a=0;a<3;a++){int s=g.stride[a];dir[a]=f[n+s]-f[n-s];}
      float inv=1.f/sqrtf(2.e-5f+dir.length2());
      for(int a=0;a<3;a++)(*norm[a])[n]=dir[a]*inv;
    }
  }
  for(auto a:norm)pad(g,*a);
  for(int k=1;k<=g.z;k++)for(int j=1;j<=g.y;j++){
    int n=g.index(1,j,k);
    for(int i=1;i<=g.x;i++,n++){
      float div=0.f;
      for(int a=0;a<3;a++){int s=g.stride[a];div+=(*norm[a])[n+s]-(*norm[a])[n-s];}
      d[n]=f[n]<.007f||f[n]>.993f?0.f:std::clamp(-.5f*div,-1.6f,1.6f);
    }
  }
  pad(g,d);
  const float mul=gamma*dt*g.inv*g.inv*.5f;
  for(int k=1;k<=g.z;k++)for(int j=1;j<=g.y;j++){
    int n=g.index(1,j,k);
    for(int i=1;i<=g.x;i++,n++)for(int a=0;a<3;a++){
      int l=n-g.stride[a];
      v[n][a]+=mul*(d[n]+d[l])*(f[n]-f[l]);
    }
  }
  // The MIC sweeps assume zero in all inactive and ghost cells.
  for(auto a:norm)std::fill(a->begin(),a->end(),.0f);
}
} // namespace sea
