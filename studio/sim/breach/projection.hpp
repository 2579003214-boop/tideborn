#pragma once
#include "hull.hpp"
#include <cstdio>
#include <numeric>
namespace sea{
enum Phase : unsigned char {AIR=0,LIQUID=1,BODY=2,WALL=3};

using Field=std::vector<float>;
struct System {
  Lattice &g;
  Boundary &solid;
  std::vector<unsigned char> phase;
  std::vector<int> wet;
  Field diagonal,pressure,residual,direction,tmp,z,precon,ap;
  int iters=0;
  float error=0,ratio=0;
  System(Lattice& lattice,Boundary& hull):g(lattice),solid(hull),phase(g.size,AIR){
    wet.reserve(g.size/3);
    for(Field *f:{&diagonal,&pressure,&residual,&direction,&tmp,&z,&precon,&ap})f->resize(g.size);
  }
  void classify(const std::vector<unsigned char> &occupancy){
    // A pressure-release surface below the computational domain allows
    // displaced deep water to replenish the volume vacated by the whale.
    wet.clear();
    for(int k=1;k<=g.z;k++)for(int j=1;j<=g.y;j++){
      const int row=g.index(0,j,k);
      for(int i=1;i<=g.x;i++){
        const int n=row+i;
        phase[n]=solid.sd[n]<-.02f*g.h?BODY:occupancy[n]>0?LIQUID:AIR;
        if(phase[n]==LIQUID)wet.push_back(n);
      }
    }
    for(int k=0;k<g.z+2;k++)for(int j=0;j<g.y+2;j++)
      phase[g.index(0,j,k)]=phase[g.index(g.x+1,j,k)]=WALL;
    for(int i=0;i<g.x+2;i++)for(int j=0;j<g.y+2;j++)
      phase[g.index(i,j,0)]=phase[g.index(i,j,g.z+1)]=WALL;
  }
  void setObstacles(std::vector<Vec>& v){
    for(const int n:solid.band){
      for(int a=0;a<3;a++){
        const int back=n-g.stride[a];
        if(phase[n]==BODY||phase[back]==BODY){
          const int b=phase[n]==BODY?n:back;
          const int other=b==n?back:n;
          v[n][a]=solid.closest[other]>=0?.5f*(solid.velocity[n][a]+solid.velocity[back][a]):solid.velocity[b][a];
        }
      }
    }
    for(int k=1;k<=g.z;k++)for(int j=1;j<=g.y;j++)
      v[g.index(1,j,k)].x=v[g.index(g.x+1,j,k)].x=0.f;
    for(int i=1;i<=g.x;i++)for(int j=1;j<=g.y;j++)
      v[g.index(i,j,1)].z=v[g.index(i,j,g.z+1)].z=0.f;
  }
  void define(const std::vector<Vec>& velocity,const std::vector<unsigned char>& occupancy,float relax){
    for(int n:wet){
      float d=0,div=0;
      for(int a=0;a<3;a++){
        int s=g.stride[a];
        d+=(phase[n-s]<BODY)+(phase[n+s]<BODY);
        div+=velocity[n+s][a]-velocity[n][a];
      }
      // Cap compression relief: the projected field stays incompressible at
      // the normal marker density. Only oversubscribed cells expand slightly.
      float correction=relax*unit((int(occupancy[n])-12)*.09f);
      diagonal[n]=max(1.f,d);
      residual[n]=d>0.?-div+correction:0.f;
    }
  }
  void factor(){
    std::fill(precon.begin(),precon.end(),0.f);
    const int w=g.w,s=g.row;
    // Seven-point MIC(0) with relaxed row sums.
    for(const int n:wet){
      const float x=precon[n-1],y=precon[n-w],v=precon[n-s];
      float extra=0;
      if(x)extra+=x*x*((phase[n-1+w]==LIQUID)+(phase[n-1+s]==LIQUID));
      if(y)extra+=y*y*((phase[n-w+1]==LIQUID)+(phase[n-w+s]==LIQUID));
      if(v)extra+=v*v*((phase[n-s+1]==LIQUID)+(phase[n-s+w]==LIQUID));
      float e=diagonal[n]-(x*x+y*y+v*v)-.938f*extra;
      if(e<diagonal[n]*.24f)e=diagonal[n];
      precon[n]=1.f/sqrtf(e);
    }
  }
  double precondition() {
    const int w=g.w,s=g.row;
    for(const int n:wet){
      const float f=residual[n]+precon[n-1]*tmp[n-1]+precon[n-w]*tmp[n-w]+precon[n-s]*tmp[n-s];
      tmp[n]=f*precon[n];
    }
    double sum=0.;
    for(auto it=wet.rbegin();it!=wet.rend();++it){
      const int n=*it;const float l=precon[n];
      z[n]=(tmp[n]+l*(z[n+1]+z[n+w]+z[n+s]))*l;
      sum+=z[n]*residual[n];
    }
    return sum;
  }
  void solve(int maxIter,float tolerance) {
    std::fill(pressure.begin(),pressure.end(),0.f);
    std::fill(direction.begin(),direction.end(),0.f);
    std::fill(z.begin(),z.end(),0.f);
    factor();
    double b2=0.;
    for(const int n:wet)b2+=square(residual[n]);
    if(b2<1.e-14){error=ratio=0;iters=0;return;}
    const double stop=b2*tolerance*tolerance;
    double rho=precondition();
    for(const int n:wet)direction[n]=z[n];
    const int w=g.w,s=g.row;
    iters=0;
    double sum=b2;
    while(iters<maxIter && rho>1.e-20){
      iters++;
      double denom=0.;
      for(const int n:wet){
        float a=direction[n]*diagonal[n]-(direction[n-1]+direction[n+1]+direction[n-w]+direction[n+w]+direction[n-s]+direction[n+s]);
        ap[n]=a;denom+=a*direction[n];
      }
      if(denom<=0.)break;
      const float alpha=float(rho/denom);
      sum=0.;
      for(const int n:wet){
        pressure[n]+=alpha*direction[n];
        residual[n]-=alpha*ap[n];
        sum+=square(residual[n]);
      }
      if(sum<stop)break;
      double next=precondition();
      float beta=float(next/rho);
      for(const int n:wet)direction[n]=z[n]+beta*direction[n];
      rho=next;
    }
    error=std::sqrt(sum/max(size_t(1),wet.size()));ratio=std::sqrt(sum/b2);
  }
  void enforce(std::vector<Vec> &velocity) const {
    for(int n:wet)for(int axis=0;axis<3;axis++){
      const int s=g.stride[axis];
      if(phase[n-s]<BODY)velocity[n][axis]-=pressure[n]-pressure[n-s];
      if(phase[n+s]==AIR)velocity[n+s][axis]+=pressure[n];
    }
  }
};
} // namespace sea
