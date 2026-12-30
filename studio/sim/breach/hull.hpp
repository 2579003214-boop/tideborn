#pragma once
#include <algorithm>
#include <array>
#include <cassert>
#include <cmath>
#include <cstdint>
#include <fstream>
#include <stdexcept>
#include <string>
#include <vector>

namespace sea {
using std::min;
using std::max;
using std::abs;
inline float square(float x){return x*x;}
inline float unit(float x){return std::clamp(x,0.f,1.f);}
inline float smooth(float x){x=unit(x);return x*x*(3.f-2.f*x);}
inline uint32_t scramble(uint32_t x){
  x^=x>>16;x*=0x7feb352dU;x^=x>>15;x*=0x846ca68bU;return x^(x>>16);
}
inline float random(uint32_t i){return (scramble(i)>>8)*(1.f/16777216);}
struct Vec {
  float x=0,y=0,z=0;
  float& operator[](int d){return (&x)[d];}
  float operator[](int d) const {return (&x)[d];}
  Vec operator+(Vec b)const{return{x+b.x,y+b.y,z+b.z};}
  Vec operator-(Vec b)const{return{x-b.x,y-b.y,z-b.z};}
  Vec operator-()const{return{-x,-y,-z};}
  Vec operator*(Vec b)const{return{x*b.x,y*b.y,z*b.z};}
  Vec operator*(float b)const{return{x*b,y*b,z*b};}
  Vec operator/(float b)const{return *this*(1.f/b);}
  Vec& operator+=(Vec b){x+=b.x;y+=b.y;z+=b.z;return *this;}
  Vec& operator-=(Vec b){x-=b.x;y-=b.y;z-=b.z;return *this;}
  Vec& operator*=(float b){x*=b;y*=b;z*=b;return *this;}
  float dot(Vec b)const{return x*b.x+y*b.y+z*b.z;}
  Vec cross(Vec b)const{return{y*b.z-z*b.y,z*b.x-x*b.z,x*b.y-y*b.x};}
  float length2()const{return dot(*this);}
  float length()const{return sqrtf(length2());}
  Vec normalized()const{return *this/std::max(length(),.00001f);}
  Vec absolute()const{return{abs(x),abs(y),abs(z)};}
  Vec inverse()const{return{1.f/x,1.f/y,1.f/z};}
  Vec limited(float m)const{float s=length2();return s>m*m?*this*(m/sqrtf(s)):*this;}
};
inline Vec mix(Vec a,Vec b,float t){return a+(b-a)*t;}
inline float mix(float a,float b,float t){return a+(b-a)*t;}
struct Quat {
  Vec a;float w=1;
  Vec rotate(Vec v)const {Vec t=a.cross(v)*2.f;return v+t*w+a.cross(t);}
  Vec local(Vec v)const {Vec t=a.cross(v)*2.f;return v-t*w+a.cross(t);}
  Quat blend(const Quat &q,float t)const{
    float sign=(a.dot(q.a)+w*q.w<0)?-1.f:1.f;
    Quat r={mix(a,q.a*sign,t),mix(w,q.w*sign,t)};
    float inv=1.f/sqrtf(r.a.length2()+square(r.w));return{r.a*inv,r.w*inv};
  }
};
struct State {
  Vec pos,rad;
  Quat rotation;
  State blend(const State& b,float t)const {
    return {mix(pos,b.pos,t),mix(rad,b.rad,t),rotation.blend(b.rotation,t)};
  }
};
struct Ellipsoid{
  State pose,before,after;
  Vec inv,inv2,extent;
  float fps;
  void setup(State current,State prev,State next,float h){
    pose=current;before=prev;after=next;fps=.5f/h;
    inv=pose.rad.inverse();inv2=inv*inv;
    Vec x=pose.rotation.rotate({pose.rad.x,0,0}),y=pose.rotation.rotate({0,pose.rad.y,0}),z=pose.rotation.rotate({0,0,pose.rad.z});
    extent={sqrtf(x.x*x.x+y.x*y.x+z.x*z.x),sqrtf(x.y*x.y+y.y*y.y+z.y*z.y),sqrtf(x.z*x.z+y.z*y.z+z.z*z.z)};
  }
  float distance(Vec p,Vec &normal,Vec &velocity)const {
    Vec q=pose.rotation.local(p-pose.pos),n=q*inv2;
    const float k0=sqrtf(max(1.e-9f,q.dot(n)));
    const float k1=sqrtf(max(1.e-12f,n.length2()));
    normal=pose.rotation.rotate(n)/k1;
    velocity=(after.pos-before.pos+after.rotation.rotate(q)-before.rotation.rotate(q))*fps;
    return k0*(k0-1.f)/k1;
  }
};
struct Hull {
  int count=0,n=0;float t0=0.,rate=1.;
  std::vector<State> keys;
  std::vector<Ellipsoid> shape;
  explicit Hull(const std::string& path){
    std::ifstream f(path,std::ios::binary);
    float h[4]{};
    if(!f.read((char*)h,sizeof(h)))throw std::runtime_error("Missing rig animation cache");
    count=int(h[0]);n=int(h[1]);t0=h[2];rate=h[3];
    if(count<2||n<1||n>1024||count>4096||rate<1)throw std::runtime_error("Bad rig animation cache");
    keys.resize(count*n);shape.resize(n);
    static_assert(sizeof(State)==10*sizeof(float),"State data packing");
    if(!f.read((char*)keys.data(),keys.size()*sizeof(State)))throw std::runtime_error("Incomplete rig cache");
  }
  State sample(int i,float t)const{
    float at=std::clamp((t-t0)*rate,.0f,float(count-1));
    int j=min(count-2,int(at));
    return keys[j*n+i].blend(keys[(j+1)*n+i],at-j);
  }
  void update(float t){
    const float epsilon=.005f;
    for(int i=0;i<n;i++)shape[i].setup(sample(i,t),sample(i,t-epsilon),sample(i,t+epsilon),epsilon);
  }
};
struct Lattice {
  Vec origin={-10,-4,-10};
  Vec dimensions={26,16,20};
  int x,y,z,w,row,size,stride[3];
  float h,inv;
  explicit Lattice(float dx,int skim=0):h(dx),inv(1.f/dx) {
    if(skim){origin={-9.6f,-1.6f,-5.28f};dimensions={24.f,6.4f,10.56f};}
    if(skim==2){origin={-8.32f,-1.6f,-3.52f};dimensions={43.2f,6.4f,7.04f};}
    if(skim==3){origin={-8.32f,-1.6f,-3.52f};dimensions={60.16f,6.4f,7.04f};}
    x=int(std::ceil(dimensions.x*inv));y=int(std::ceil(dimensions.y*inv));z=int(std::ceil(dimensions.z*inv));
    w=x+2;row=w*(y+2);
    size=row*(z+2);stride[0]=1;stride[1]=w;stride[2]=row;
  }
  int index(int i,int j,int k) const {return i+j*w+k*row;}
  int index(Vec p)const{
    Vec q=(p-origin)*inv;
    return index(std::clamp(int(q.x)+1,1,x),std::clamp(int(q.y)+1,1,y),std::clamp(int(q.z)+1,1,z));
  }
  Vec center(int i,int j,int k)const{
    return origin+Vec{(i-.5f)*h,(j-.5f)*h,(k-.5f)*h};
  }
};
struct Boundary {
  Lattice &grid;
  Hull &animal;
  std::vector<float> sd;
  std::vector<Vec> velocity;
  std::vector<int16_t> closest;
  std::vector<int> band;
  Boundary(Lattice &g,Hull &body):grid(g),animal(body),sd(g.size,1000.f),velocity(g.size),closest(g.size,-1){band.reserve(g.size/12);}
  void update(float t) {
    animal.update(t);
    for(int n:band){sd[n]=1000.f;velocity[n]={};closest[n]=-1;}
    band.clear();
    for(int m=0;m<animal.n;m++){
      const Ellipsoid& e=animal.shape[m];
      const float margin=grid.h*2.4f;
      Vec r=e.extent+Vec{margin,margin,margin};
      Vec lo=(e.pose.pos-r-grid.origin)*grid.inv, hi=(e.pose.pos+r-grid.origin)*grid.inv;
      const int ax=max(1,int(std::floor(lo.x+.5f))), bx=min(grid.x,int(std::ceil(hi.x+.5f)));
      const int ay=max(1,int(std::floor(lo.y+.5f))), by=min(grid.y,int(std::ceil(hi.y+.5f)));
      const int az=max(1,int(std::floor(lo.z+.5f))), bz=min(grid.z,int(std::ceil(hi.z+.5f)));
      if(ax>bx||ay>by||az>bz)continue;
      for(int k=az;k<=bz;k++)for(int j=ay;j<=by;j++)for(int i=ax;i<=bx;i++){
        const int n=grid.index(i,j,k);
        Vec p=grid.center(i,j,k),normal,vel;
        float d=e.distance(p,normal,vel);
        if(d>margin||d>=sd[n])continue;
        if(closest[n]<0)band.push_back(n);
        sd[n]=d;velocity[n]=vel;closest[n]=int16_t(m);
      }
    }
  }
  bool collide(Vec &pos,Vec &vel,float stick) const {
    const int n=grid.index(pos);
    if(closest[n]<0 || sd[n]>grid.h*1.49f)return false;
    const auto &el=animal.shape[closest[n]];
    Vec N,V;
    float d=el.distance(pos,N,V);
    float slop=.165f*grid.h;
    if(d<slop){
      pos+=N*(slop-d);
      Vec relative=vel-V;
      const float separation=relative.dot(N);
      if(separation<0.)vel-=N*separation;
      vel=mix(vel,V,stick);
      return true;
    }
    return false;
  }
};
} // namespace sea
