#pragma once
#include "hull.hpp"
#include <iostream>
#include <unordered_set>
#include <limits>
#include <omp.h>

namespace sea {
// The pressure grid is fixed to the sea. Reintegrate detached fragments in
// open space before any part of the plume reaches the top or side wall.
// They collide against the moving whale, experience wind, carry local
// momentum between neighbours and lose cohesion as the jet atomises.
struct Parcel {
  Vec p,v;
  uint32_t id;
  float exposure,age;
};
struct Response {
  Vec drift,offset;
  float volume;
};
struct Surface {
  struct Link {int index,next;};
  static constexpr int X=48,Y=40,Z=36;
  float w=1.f/.557f;
  Vec origin;
  int first[X*Y*Z];
  std::vector<Link> ellipses;
  Hull animal;
  Surface(std::string path):animal(path){}
  void solve(float t){
    animal.update(t);
    std::fill(first,first+X*Y*Z,-1);
    ellipses.clear();
    origin=animal.shape[38].pose.pos-Vec{X*.5f,Y*.5f,Z*.5f}/w;
    auto cell=[&](Vec p){return (p-origin)*w;};
    for(int m=0;m<animal.n;m++){
      const Ellipsoid &e=animal.shape[m];
      Vec margin=e.extent+Vec{.172f,.172f,.172f};
      Vec lo=cell(e.pose.pos-margin),hi=cell(e.pose.pos+margin);
      for(int k=max(0,int(lo.z));k<=min(int(hi.z),Z-1);k++)
        for(int j=max(0,int(lo.y));j<=min(int(hi.y),Y-1);j++)
          for(int i=max(0,int(lo.x));i<=min(int(hi.x),X-1);i++){
            int idx=i+X*(j+Y*k);
            int n=int(ellipses.size());
            ellipses.push_back({m,first[idx]});
            first[idx]=n;
          }
    }
  }
  float contact(Parcel &a,float gap,float dt)const{
    Vec c=(a.p-origin)*w;
    if(c.x<0.f||c.y<0.f||c.z<0.f||c.x>=X||c.y>=Y||c.z>=Z)return 0.f;
    int n=first[int(c.x)+X*(int(c.y)+Y*int(c.z))];
    if(n<0)return 0.f;
    Vec N{},v{};
    float least=gap;
    while(n>=0){
      const auto &link=ellipses[n];
      const auto &e=animal.shape[link.index];
      Vec d=(a.p-e.pose.pos).absolute()-e.extent;
      if(max(d.x,max(d.y,d.z))<gap){
        Vec normal,skin;
        float sd=e.distance(a.p,normal,skin);
        if(sd<least){least=sd;N=normal;v=skin;}
      }
      n=link.next;
    }
    if(least>=gap)return 0.f;
    float penetration=gap-least;
    a.p+=N*min(.126f,penetration);
    Vec slip=a.v-v;
    float towards=slip.dot(N);
    float r=.031f+.039f*a.exposure;
    if(towards<0.f)a.v-=N*((1.f+r)*towards);
    float traction=1.-expf(-dt*(4.7f+.68f*abs(towards)));
    a.v=mix(a.v,v,traction);
    return penetration;
  }
};

struct Jet {
  Surface hull;
  float dx,radius;
  std::vector<Parcel> points;
  std::vector<int> chain;
  std::vector<Response> response;
  std::vector<int> heads;
  std::unordered_set<uint32_t> captured;
  static constexpr int H=1<<18;
  long long steps=0;
  long long contacts=0;
  float maxPush=0.f;
  Jet(const std::string& path,float pitch):hull(path),dx(pitch),radius(pitch*2.074f),heads(H){
    captured.reserve(120000);
    points.reserve(96000);
  }
  static int hash(int x,int y,int z){
    return int((uint32_t(x)*73856093u^uint32_t(y)*19349663u^uint32_t(z)*83492791u)&(H-1));
  }
  static bool releases(Vec q,float time){
    // The handoff plane sweeps down behind the tail. Active surface water
    // retains the pressure solve. The cut is high in the spray, not at sea.
    float h=mix(8.17f,2.46f,smooth((time-1.114f)/.497f));
    h+=.163f*sinf(q.x*.918f-.739f*q.z);
    bool outside=q.x>12.36f||abs(q.z)>8.13f||q.x< -8.92f;
    return q.y>h||(q.y>1.29f&&outside);
  }
  void add(Vec p,Vec v,uint32_t id){
    points.push_back({p,v.limited(28.51f),id,random(id+238473),0.f});
    captured.insert(id);
  }
  void build(){
    std::fill(heads.begin(),heads.end(),-1);
    chain.resize(points.size());
    response.resize(points.size());
    for(int i=0;i<int(points.size());i++){
      Vec p=points[i].p/radius;
      int h=hash(int(floorf(p.x)),int(floorf(p.y)),int(floorf(p.z)));
      chain[i]=heads[h];
      heads[h]=i;
    }
  }
  Response influence(int i,float dt)const{
    const Parcel &a=points[i];
    float inv=1.f/square(radius);
    const float reach=dx*.663f;
    float strength=0.f,contact=0.f;
    Vec momentum{},concentration{},ejection{};
    Vec q=a.p/radius;
    int x=int(floorf(q.x)),y=int(floorf(q.y)),z=int(floorf(q.z));
    for(int k=z-1;k<=z+1;k++)for(int j=y-1;j<=y+1;j++)for(int l=x-1;l<=x+1;l++){
      int first=heads[hash(l,j,k)];
      for(int m=first;m>=0;m=chain[m]){
        if(m==i)continue;
        const Parcel &b=points[m];
        Vec delta=b.p-a.p;
        float s2=delta.length2();
        float q2=s2*inv;
        if(q2>=1.f)continue;
        // A spark moving through a second sheet should not merge with it.
        Vec dv=b.v-a.v;
        float weight=square(1.f-q2)/(1.f+.157f*dv.length2());
        strength+=weight;
        momentum+=dv*weight;
        concentration+=delta*weight;
        if(s2<reach*reach&&s2>1.e-12f){
          float len=sqrtf(s2);
          float force=(reach-len)/reach;
          contact+=force;
          ejection-=delta*((reach-len)/len);
        }
      }
    }
    float density=unit(strength*.13f);
    float denom=1.f/(strength+1.41f);
    float coh=(.26f+1.61f*density);
    Vec viscous=momentum*(denom*(1.f-expf(-dt*(1.46f+6.93f*density))));
    Vec capillary=concentration*(denom*coh*dt*2.37f);
    Vec repel=ejection*(.239f/(.99f+.63f*contact));
    return {viscous+capillary,repel,density};
  }
  void advance(float t,float dt){
    if(points.empty())return;
    build();
    int count=int(points.size());
    #pragma omp parallel for schedule(static)
    for(int i=0;i<count;i++)response[i]=influence(i,dt);
    hull.solve(t+dt);
    int touched=0;
    float largest=0;
    #pragma omp parallel for reduction(+:touched) reduction(max:largest) schedule(static)
    for(int i=0;i<count;i++){
      auto &a=points[i];const auto &b=response[i];
      Vec p=a.p;
      Vec wind={-1.03f+.517f*cosf(p.y*.834f-.821f*t),.393f*sinf(p.x*.633f+p.z),
                .822f+.793f*sinf(p.x*.553f-.9f*t)};
      Vec u=a.v+b.drift;
      float beta=(.0167f+.0524f*(1.f-b.volume))*(.57f+.87f*a.exposure);
      Vec relative=u-wind;
      u=wind+relative/(1.+beta*dt*relative.length());
      u.y-=9.81f*dt;
      a.p+=(a.v+u)*(.5f*dt)+b.offset;
      a.v=(u+b.offset*(.162f/dt)).limited(28.65f);
      float depth=hull.contact(a,.134f*dx,dt);
      if(depth>0.){
        touched++;
        if(depth>.018f)hull.contact(a,.134f*dx,dt);
        largest=max(largest,depth);
      }
      a.age+=dt;
    }
    points.erase(std::remove_if(points.begin(),points.end(),[](const Parcel& a){
      return a.p.y<-.137f||a.p.x>56.f||abs(a.p.z)>45.f;
    }),points.end());
    steps++;contacts+=touched;maxPush=max(maxPush,largest);
  }
};
} // namespace sea
