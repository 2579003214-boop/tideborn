#pragma once
// Periodic east-west and north-south. Closed top and bottom. Interior cells
// occupy [1..nx] × [1..ny] × [1..nz]. Contiguous memory runs along east.
#include <algorithm>
#include <array>
#include <cmath>
#include <memory>
#include <random>
#include <cstdint>
#include <fstream>
#include <string>
#include <vector>
#include <stdexcept>
#include <cstdio>
#include <iostream>
#include <chrono>

namespace sky {
using std::min;
using std::max;
inline float sq(float a){return a*a;}
inline float unit(float v){return min(1.f,max(0.f,v));}
inline float smooth(float v){v=unit(v);return (3.f-2.f*v)*v*v;}
inline float mask(float a,float b,float v){return smooth((v-a)/(b-a));}
inline float fade(float t){return t*t*t*(10+t*(-15+6*t));}
inline float fract(float x){return x-std::floor(x);}
inline float mix(float a,float b,float w){return a+(b-a)*w;}
inline uint32_t scramble(uint32_t n){
  n^=n>>16;n*=0x7feb352du;n^=n>>15;n*=0x846ca68bu;return n^(n>>16);
}
inline float hash(uint32_t k){return float(scramble(k)>>8)*(1.f/16777216.f);}
inline float rand3(int i,int j,int k,uint32_t seed){
  return hash(i*0x7e6caf3du+j*0x9e3779b9u+k*0x8da6b343u+seed);
}
inline float value(float x,float y,float z,int cycle,uint32_t seed=50328){
  x=fract(x)*cycle;y=fract(y)*cycle;z=fract(z)*cycle;
  int i=int(x),j=int(y),k=int(z);
  float u=fade(x-i),v=fade(y-j),w=fade(z-k);
  i%=cycle;j%=cycle;k%=cycle;
  int nx=(i+1)%cycle,ny=(j+1)%cycle,nz=(k+1)%cycle;
  auto row=[&](int b,int c){return mix(rand3(i,b,c,seed),rand3(nx,b,c,seed),u);};
  return mix(mix(row(j,k),row(ny,k),v),mix(row(j,nz),row(ny,nz),v),w);
}
inline float fbm(float x,float y,float z,int f0,int levels,uint32_t seed=1734){
  float sum=0.f,amp=1.f,total=0.f;
  for(int i=0;i<levels;i++){
    sum+=value(x,y,z,f0,seed+863*i)*amp;
    total+=amp;
    x+=.161f;y-=.243f;z+=.119f;
    amp*=.519f;f0*=2;
  }
  return sum/total;
}
struct Grid{
  int x,y,z,w,d,stride,size,cells;
  Grid(int nx,int ny,int nz):x(nx),y(ny),z(nz),w(x+2),d(z+2),stride(w*d),size(stride*(y+2)),cells(x*y*z){}
  int at(int i,int j,int k)const{return i+j*stride+k*w;}
  template<class Function> void visit(Function fn)const{
    #pragma omp parallel for collapse(2) schedule(static) if(cells>32500)
    for(int j=1;j<=y;j++)for(int k=1;k<=z;k++){
      int idx=at(1,j,k);
      for(int i=1;i<=x;i++,idx++)fn(i,j,k,idx);
    }
  }
  template<class T> void boundary(std::vector<T>& values)const{
    #pragma omp parallel for schedule(static) if(cells>135000)
    for(int j=1;j<=y;j++){
      for(int k=1;k<=z;k++){
        values[at(0,j,k)]=values[at(x,j,k)];
        values[at(x+1,j,k)]=values[at(1,j,k)];
      }
      for(int i=0;i<=x+1;i++){
        values[at(i,j,0)]=values[at(i,j,z)];
        values[at(i,j,z+1)]=values[at(i,j,1)];
      }
    }
    for(int i=0;i<stride;i++){
      values[i]=values[i+stride];
      values[i+stride*(y+1)]=values[i+stride*y];
    }
  }
};

// V-cycle for the pressure projection on a face-centred velocity lattice.
// Cell size doubles at each coarsening, hence the factor of four when
// restricting residuals; each coarse value averages its eight children.
struct Pressure {
  Grid g;
  std::unique_ptr<Pressure> coarse;
  std::vector<float> p,rhs;
  explicit Pressure(Grid domain):g(domain),p(g.size),rhs(g.size){
    if(g.x>9 && g.y>4 && !(g.x%2||g.y%2||g.z%2))
      coarse=std::make_unique<Pressure>(Grid(g.x/2,g.y/2,g.z/2));
  }
  float sum(const int a)const{
    return p[a-1]+p[a+1]+p[a-g.w]+p[a+g.w]+p[a-g.stride]+p[a+g.stride];
  }
  void relax(int n){
    for(int l=0;l<n;l++){
      for(int phase=0;phase<2;phase++){
        g.boundary(p);
        #pragma omp parallel for collapse(2) schedule(static) if(g.cells>32768)
        for(int j=1;j<=g.y;j++)for(int k=1;k<=g.z;k++){
          const int a=g.at(0,j,k),off=1+((j+k+phase)&1);
          for(int i=a+off;i<=a+g.x;i+=2)p[i]=(sum(i)-rhs[i])*(1.f/6.f);
        }
      }
    }
    g.boundary(p);
  }
  void cycle(){
    if(!coarse){relax(24);return;}
    relax(2);
    Pressure &sub=*coarse;
    const auto residual=[&](int a){return rhs[a]-sum(a)+6.f*p[a];};
    sub.g.visit([&](int i,int j,int k,int u){
      const int a=g.at(2*i-1,2*j-1,2*k-1);
      float r=0;
      for(int layer:{a,a+g.stride}) {
        r+=residual(layer)+residual(layer+1)+residual(layer+g.w)+residual(layer+g.w+1);
      }
      sub.rhs[u]=.5f*r;
    });
    std::fill(sub.p.begin(),sub.p.end(),0.f);sub.cycle();
    g.visit([&](int i,int j,int k,int n){
      const int a=sub.g.at((i+1)/2,(j+1)/2,(k+1)/2);
      int x=i%2?-1:1,y=j%2?-sub.g.stride:sub.g.stride,z=k%2?-sub.g.w:sub.g.w;
      const auto u=[&](int start){return .75f*sub.p[start]+.25f*sub.p[start+x];};
      const auto v=[&](int start){return .75f*u(start)+.25f*u(start+z);};
      p[n]+=.75f*v(a)+.25f*v(a+y);
    });
    relax(2);
  }
  void solve(int cycles){
    std::fill(p.begin(),p.end(),0.f);
    for(int c=0;c<cycles;c++)cycle();
  }
  float error()const{
    double err=0.,base=0.;
    for(int j=1;j<=g.y;j++)for(int k=1;k<=g.z;k++)for(int i=1;i<=g.x;i++){
      int n=g.at(i,j,k);
      err+=sq(rhs[n]-sum(n)+6.f*p[n]);base+=sq(rhs[n]);
    }
    return float(std::sqrt(err/(base+1e-24)));
  }
};
} // namespace sky
