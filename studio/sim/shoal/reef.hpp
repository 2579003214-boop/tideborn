#pragma once
#include <algorithm>
#include <array>
#include <cmath>
#include <cstdint>
#include <utility>
#include <random>
#include <vector>
#include <fstream>
#include <stdexcept>
#include <cstdio>
#include <cstdlib>
#include <chrono>
#include <string>
#include <omp.h>
using namespace std;
constexpr float PI=3.141592653589793f,TAU=PI*2;
inline float sat(float x){return max(0.f,min(1.f,x));}
inline float sq(float x){return x*x;}
inline float cubic(float x){x=sat(x);return x*x*(3-2*x);}
inline float ease(float a,float b,float x){return cubic((x-a)/(b-a));}
inline float lerp(float a,float b,float x){return a+(b-a)*x;}
inline float norm(float x,float y,float z){return sqrtf(sq(x)+sq(y)+sq(z));}
struct V{
  float x=0,y=0,z=0;
  V operator+(V v)const{return{x+v.x,y+v.y,z+v.z};}
  V operator-(V v)const{return{x-v.x,y-v.y,z-v.z};}
  V operator-()const{return{-x,-y,-z};}
  V operator*(float h)const{return{x*h,y*h,z*h};}
  V operator/(float h)const{return(*this)*(1.f/h);}
  V&operator+=(V v){x+=v.x;y+=v.y;z+=v.z;return *this;}
  V&operator-=(V v){x-=v.x;y-=v.y;z-=v.z;return *this;}
  V&operator*=(float s){x*=s;y*=s;z*=s;return *this;}
  float dot(V v)const{return x*v.x+y*v.y+z*v.z;}
  V cross(V v)const{return {y*v.z-z*v.y,z*v.x-x*v.z,x*v.y-y*v.x};}
  float len2()const{return dot(*this);}
  float length()const{return sqrtf(len2());}
  V normal()const{return (*this)/sqrtf(len2()+1.e-20f);}
  V limited(float l)const{return len2()>l*l?(*this)*(l/length()):*this;}
};
inline V lerp(V a,V b,float t){return a+(b-a)*t;}
constexpr V X{1,0,0},Y{0,1,0},Z{0,0,1};
template<class T>void put(ofstream& out,const T& val){out.write((const char*)&val,sizeof(T));}
struct Path{
  struct Knot{float x,y,t,r;};
  struct Guide{V sun,eye;};
  Knot line[2801];Guide eye[601];
  void load(const char* file){
    ifstream in(file);
    for(auto& x:line)in>>x.x>>x.y>>x.t>>x.r;
    for(auto& y:eye)in>>y.sun.x>>y.sun.y>>y.sun.z>>y.eye.x>>y.eye.y>>y.eye.z;
    if(!in)throw runtime_error("missing camera path");
  }
  Knot get(float d)const{
    float q=clamp(d*100.f+800.f,.001f,2799.999f);int k=(int)q;float u=q-k;
    const auto& a=line[k];const auto& b=line[k+1];
    return {lerp(a.x,b.x,u),lerp(a.y,b.y,u),lerp(a.t,b.t,u),lerp(a.r,b.r,u)};
  }
  Guide at(float time)const{
    float q=clamp(time*100.f+100.f,.001f,599.999f);int k=int(q);
    return {lerp(eye[k].sun,eye[k+1].sun,q-k),lerp(eye[k].eye,eye[k+1].eye,q-k)};
  }
};
static mt19937 generator(544234);
static uniform_real_distribution<float> uni(0,1);
static normal_distribution<float> normdist(0,1);
inline float randf(float a=0,float b=1){return lerp(a,b,uni(generator));}
inline float gauss(){return normdist(generator);}
inline V scatter(){return V{gauss(),gauss(),gauss()}.normal();}
// A smooth integrated velocity ramp from the transverse current into the eddy.
inline float ramp(float t,float width){
  if(t<-.5f*width)return 0;
  if(t>.5f*width)return t;
  const float q=t/width+.5f;
  return q*q*q*width*(1-.5f*q);
}
struct Fish{
  // Permanent material label
  float radius,azimuth,station,phase,cruise,reflex,length,side,species,scale,turn,zflow;
  // State in world space
  V p,v,n,goal,guide,force,previous;
  float speed;
  int group;
  V target(const Path& path,float s,float clearance,float spin,float lead)const{
    auto c=path.get(station);
    float dt=s-c.t;
    float age=dt+reflex;
    const float offset=age+lead-.032f*min(6.f,radius);
    const float after=ramp(offset,.68f),before=offset-after;
    const float b=before*(.269f+.731f/sqrtf(1.f+.092f*before*before));
    const float turnTime=after*(1.-.13f*ease(2.3f,5.2f,after));
    const float open=ease(-.731f,.197f,age)*lerp(1.f,1.137f,ease(.11f,1.6f,age));
    const float h=c.r*open*clearance;
    float d=station+after*zflow+.131f*sinf(azimuth*3.1f+radius*1.39f-.73f*s);
    d+=.033f*sinf(phase+2.31f*s);
    auto bend=path.get(d);
    float r=radius;
    // A compressed ring of higher density forms at the moving front.
    const float squeeze=expf(-radius*radius*.127f);
    r+=h*expf(-.768f*radius)*(.682f+.318f*squeeze);
    r=max(r,h*.983f);
    const float omega=spin*turn/(.661f+.539f*radius);
    float a=azimuth+omega*turnTime+.014f*sinf(phase+s*2.41f);
    const float puff=sinf(2.*a+station*.74f-.663f*s);
    const float sway=cosf(a*5.f+radius*1.71f-d*.721f+.36f*s);
    float small=sinf(7.42f*a+2.6f*radius+station-s*.619f);
    const float roll=.265f*sinf(.67f*d-s*.383f);
    float sx=r*(1.f+.084f*puff+.043f*sway);
    float sy=r*(.937f+.055f*sway-.039f*small);
    float ox=cosf(a)*sx;
    float oy=sinf(a)*sy;
    float x=ox-.162f*roll*oy+cruise*b;
    float y=oy+roll*ox+.124f*b*sinf(radius*1.2f+station*.51f+2.3f);
    float shift=.13f*sin(d*.724f+radius*.6f-.821f*s);
    float curtain=.18f*sinf(x*.714f+station*.624f+phase*.17f);
    y+=shift*squeeze;
    x+=.083f*sinf(1.43f*d-.732f*s+2.274f*radius);
    d+=.07f*small+.17f*sway+.081f*oy+curtain;
    return {bend.x+x,bend.y+y,-d};
  }
};
struct Hash {
  static constexpr int N=1<<17;
  static constexpr float h=.476f,inv=1.f/h;
  vector<int> head,next;
  Hash(int count):head(N,-1),next(count,-1){}
  int bin(int x,int y,int z)const{return int((12582917u*uint32_t(x)+4256249u*uint32_t(y)+741457u*uint32_t(z))&(N-1));}
  void fill(const vector<Fish>& fishes){
    std::fill(head.begin(),head.end(),-1);
    for(int i=0;i<(int)fishes.size();i++){
      V p=fishes[i].p;
      int k=bin(floorf(p.x*inv),floorf(p.y*inv),floorf(p.z*inv));
      next[i]=head[k];head[k]=i;
    }
  }
  template<class Func>void find(V p,Func fn)const{
    const int a=floorf(p.x*inv),b=floorf(p.y*inv),c=floorf(p.z*inv);
    for(int z=c-1;z<=c+1;z++)
      for(int y=b-1;y<=b+1;y++)
        for(int x=a-1;x<=a+1;x++)
          for(int i=head[bin(x,y,z)];i!=-1;i=next[i])fn(i);
  }
};
// Closest vector between two finite axial capsules.
inline V capsule(V a,V b,V diff,float ra,float rb){
  const float c=a.dot(b),d=a.dot(diff),e=b.dot(diff);
  const float denom=1-c*c;
  float s=denom>1.e-5f?clamp((c*e-d)/denom,-ra,ra):0.f;
  const float t=clamp(e+c*s,-rb,rb);
  s=clamp(c*t-d,-ra,ra);
  return diff+a*s-b*t;
}
