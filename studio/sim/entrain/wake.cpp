// Lagrangian aeration of the first downstroke. SI units, +Y is up.
// A finite vortex filament carries circulation. Its desingularized
// Biot-Savart velocity also transports a cloud of buoyant air inclusions.
#include <algorithm>
#include <array>
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <cstdint>
#include <fstream>
#include <iostream>
#include <random>
#include <stdexcept>
#include <vector>
#include <omp.h>
using namespace std;
constexpr float PI=3.141592653589793f, TAU=2*PI;
constexpr int hz=120, fps=24, substeps=hz/fps;
constexpr float dt=1.f/hz;
struct P {
  float x=0,y=0,z=0;
  P operator+(P b)const{return {x+b.x,y+b.y,z+b.z};}
  P operator-(P b)const{return {x-b.x,y-b.y,z-b.z};}
  P operator*(float k)const{return {x*k,y*k,z*k};}
  P& operator+=(P b){x+=b.x;y+=b.y;z+=b.z;return *this;}
  float len2()const{return x*x+y*y+z*z;}
  P norm()const{return *this*(1/sqrtf(len2()+1.e-18f));}
};
inline P cross(P a,P b){return {a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x};}
static mt19937 seed(21109);
static uniform_real_distribution<float> U(0,1);
static normal_distribution<float> N(0,1);
float unif(float a=0,float b=1){return a+(b-a)*U(seed);}
float normal(){return N(seed);}
constexpr P X{1,0,0},Y{0,1,0},Z{0,0,1};
struct Point {P p;float r;};
vector<Point> path;
Point light(float t){
  const float k=clamp(t*180+160,.01f,float(path.size()-2));
  const int i=int(k);
  return {path[i].p*(i+1-k)+path[i+1].p*(k-i),path[i].r};
}
struct Ring {
  int birth, n, index;
  float gamma, core, life;
  vector<P> p;
};
struct Element {P center,dl;float sigma;};
struct Bundle{
  P center;
  float range2;
  vector<Element> line;
};
vector<Bundle> vortices;
vector<Ring> rings;
struct Gas{
  P q,v,spin;
  float r,spinRate,fall,slip,wobble;
  int birth;
  vector<P> samples;
};
vector<Gas> beads;
void source(int j,int tick){
  bool primary=j==0;
  const float t=tick*dt;
  const int n=primary?64:24;
  const Point lamp=light(t-.064f);
  P d=(light(t+.04f).p-light(t-.18f).p).norm();
  P center=lamp.p;
  if(primary){d=P{.042f,-1,.076f}.norm();center={.014f,-.297f,.003f};}
  if(j==1){d=P{-.137f,-1,-.107f}.norm();center={.016f,-.498f,-.018f};}
  if(j>1){
    d=(d+P{normal()*.164f,normal()*.03f,normal()*.157f}).norm();
    center+=P{normal(),normal()*.52f,normal()}*.0195f;
  }
  const P axis=cross(d,Z).norm() * -1.f;
  const P perp=cross(d,axis).norm();
  const float R=primary?.1365f:j==1?.072f:lamp.r*unif(1.86f,3.49f);
  const float circulation=primary?.152f:j==1?.053f:unif(.034f,.081f)*min(1.f,R/.089f);
  const float core=primary?.0192f:R*unif(.201f,.312f);
  const float life=primary?1.42f:unif(.52f,1.07f);
  struct Mode{float a,b,c,m;};
  const float distort=primary?.301f:1.f;
  Mode m[4];
  for(int i=0;i<4;i++)m[i]={unif(0,TAU),unif(0,TAU),distort*unif(.057f,.169f)*powf(.62f,float(i)),float(i+2)};
  auto knot=[&](float a){
    float q=1,h=0;
    for(auto r:m){q+=r.c*sinf(a*r.m+r.a);h+=r.c*cosf(a*r.m+r.b);}
    const P radial=axis*cosf(a)+perp*sinf(a);
    return center+(radial*q+d*h)*R;
  };
  Ring r{tick,n,j,circulation,core,life,{}};
  for(int i=0;i<n;i++)r.p.push_back(knot(i*(TAU/n)));
  rings.push_back(r);
  // Air threads separate into uneven groups, with small satellites.
  const int count=primary?2900:j==1?1060:j<10?530:369;
  const float phase=unif(0,TAU);
  int cluster=0;
  P p,jet;
  float spread=0;
  for(int k=0;k<count;k++){
    if(!cluster--){
      cluster=unif(0,primary?22.f:18.f);
      float a=unif(0,TAU);
      float b=unif(0,TAU),tight=powf(unif(),2.f);
      P radial=axis*cosf(a)+perp*sinf(a);
      float rho=R*unif(.022f,.276f)*(1+.46f*sinf(4*a+phase));
      if(primary)rho+=.0037f;
      if(unif()<.2f)rho*=unif(1.79f,3.24f);
      p=knot(a)+(radial*cosf(b)+d*sinf(b))*rho;
      if(!primary && unif()<.28f)p=center+radial*R*unif(.12f,1.31f)+d*unif(-.079f,.108f);
      if(primary && unif()<.147f)p+=P{normal(),normal(),normal()}*.108f;
      jet=d*unif(.14f,.43f)+radial*unif(-.106f,.184f);
      spread=R*(.026f+tight*.177f);
    }
    P q=p+P{normal(),normal(),normal()}*spread;
    const float v=unif();
    float size=.00024f*expf(v*2.463f);
    if(unif()<.053f)size*=unif(1.87f,3.43f);
    if(primary)size*=.617f;
    else size*=min(1.72f,1.f+.22f*max(0.f,t));
    q.y=min(q.y,-.013f);
    float speed=min(.263f,2.17e6f*size*size)*(1.-.13f*tanhf(size*340.f));
    P spin=P{normal(),0,normal()}.norm();
    Gas g{q,jet*unif(.65f,1.1f),spin,size,unif(11.f,25.f),speed,
      1-expf(-dt/(.0035f+min(22.f*size,.09f))),
      speed*clamp((size-.0005f)*1600,0.f,1.f)*unif(.1f,.76f),tick,{}};
    g.samples.reserve(109);
    beads.push_back(move(g));
  }
}
void rollup(float t){
  vortices.clear();
  for(auto& ring:rings){
    float age=t-ring.birth*dt;
    const float fade=expf(-age/ring.life);
    if(fade<.049f)continue;
    Bundle& b=vortices.emplace_back();
    auto& p=ring.p;
    const int n=ring.n;
    for(auto q:p)b.center+=q;
    b.center=b.center*(1.f/n);
    float rad=0;
    b.line.reserve(n);
    const float gamma=ring.gamma*fade/(4*PI);
    const float core2=ring.core*ring.core+age*.000214f;
    for(int k=0;k<n;k++){
      P a=p[k],z=p[(k+1)%n];
      rad=max(rad,(a-b.center).len2());
      b.line.push_back({(a+z)*.5f,(z-a)*gamma,core2});
    }
    b.range2=rad*24.f+.0237f;
  }
}
P induced(P q,float t){
  P vel;
  for(const auto& ring:vortices){
    float d=(q-ring.center).len2();
    if(d>=ring.range2)continue;
    float x=0,y=0,z=0;
    const int n=(int)ring.line.size();
    const Element* row=ring.line.data();
    #pragma omp simd reduction(+:x,y,z)
    for(int j=0;j<n;j++){
      auto e=row[j];
      P a=q-e.center;
      const float d2=a.len2()+e.sigma;
      const float s=1.f/(d2*sqrtf(d2));
      const P v=cross(e.dl,a)*s;
      x+=v.x;y+=v.y;z+=v.z;
    }
    vel+=P{x,y,z}*min(1.f,2.3f*(1.f-d/ring.range2));
  }
  // Low frequency, divergence-free current.
  vel.x+=.039f*sinf(3.4f*q.z+4.3f*q.y+t)+.021f*sinf(17*q.y-2.3f*t);
  vel.y+=.031f*cosf(8.2f*q.x-6.14f*q.z+1.41f*t);
  vel.z+=.045f*cosf(6.4f*q.x+3.15f*q.y-t)-.017f*sinf(25*q.y+1.17f*t);
  return vel;
}
template<class T>void put(ofstream& out,const T& val){out.write((const char*)&val,sizeof(T));}
int main(int argc,char**argv){
  if(argc<3)return 1;
  ifstream in(argv[1]);Point p;float t;
  while(in>>t>>p.p.x>>p.p.y>>p.p.z>>p.r)path.push_back(p);
  if(path.size()!=1121)throw runtime_error("missing path");
  int next=-22, j=0;
  vector<P> torus;
  double start=omp_get_wtime();
  for(int tick=-22;tick<=530;tick++){
    if(tick==next){
      source(j,tick);
      next+=j==0?4:j==1?11:int(unif(12,22));
      j++;
    }
    t=tick*dt;
    if(tick>=0 && tick%substeps==0){
      if(tick<=235)for(auto q:rings[0].p)torus.push_back(q);
      for(auto& g:beads)g.samples.push_back(g.q);
    }
    rollup(t);
    #pragma omp parallel for schedule(dynamic,256) num_threads(3)
    for(int i=0;i<int(beads.size());i++){
      auto& g=beads[i];
      const float age=t-g.birth*dt;
      P desired=induced(g.q+g.v*(dt*.5f),t);
      desired.y+=g.fall;
      desired+=g.spin*(g.wobble*sinf(age*g.spinRate));
      g.v+=(desired-g.v)*g.slip;
      g.q+=g.v*dt;
    }
    for(auto& r:rings){
      if((t-r.birth*dt)>3.15f*r.life)continue;
      vector<P> before=r.p;
      for(int k=0;k<r.n;k++){
        const P q=before[k];
        const P avg=(before[(k+r.n-1)%r.n]+before[(k+1)%r.n])*.5f;
        const P velocity=induced(q,t);
        P vMid=induced(q+velocity*(dt*.5f),t+dt*.5f);
        r.p[k]+=vMid*dt+(avg-q)*.041f;
      }
    }
    if(tick>=0&&tick%60==0){
      P c;for(auto q:rings[0].p)c+=q;c=c*(1.f/rings[0].n);
      float rad=0;for(auto q:rings[0].p)rad+=(q-c).len2();rad=sqrtf(rad/rings[0].n);
      printf("%4.1fs | %d rings %d beads | leading center %.4f %.4f %.4f R %.4f | %.2fs\n",t,j,int(beads.size()),c.x,c.y,c.z,rad,omp_get_wtime()-start);
      fflush(stdout);
    }
  }
  ofstream out(argv[2],ios::binary);
  if(!out)return 2;
  put(out,int(beads.size()));put(out,fps);put(out,int(torus.size()));put(out,rings[0].n);
  for(auto q:torus)put(out,q);
  for(auto& g:beads){
    put(out,g.birth);put(out,g.r);put(out,int(g.samples.size()));
    for(auto v:g.samples)put(out,v);
  }
  printf("elapsed %.3f seconds, %d inclusions\n",omp_get_wtime()-start,int(beads.size()));
}
