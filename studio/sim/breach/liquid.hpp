#pragma once
#include "projection.hpp"
#include "capillary.hpp"
#include <chrono>
#include <iomanip>
#include <iostream>
#include <random>
namespace sea {
struct Options {
  std::string path="qa/tmp/breach/whale.hull",name="qa/tmp/breach/plume";
  float spacing=.22f, ratio=.951f,drag=.094f, g=9.81f,cfl=.76f;
  float wind=.0f;
  float tension=0.f;
  int quill=0;
  float start=-.39f,end=3.31f, fps=36.f,relax=.093f,tol=.00037f;
  int maxIter=96,keep=8,seed=76345,sub=2;
};
struct Marker{ Vec p,v;uint32_t id; };
struct FaceWeights{
  int i;float a,b,c;
  FaceWeights(const Lattice &g,Vec p,int d){
    p[d]+=.5f;
    int x=int(p.x),y=int(p.y),z=int(p.z);
    i=g.index(x,y,z);a=p.x-x;b=p.y-y;c=p.z-z;
  }
};
struct Ballistic {uint32_t id;int16_t x,y,z;uint16_t v;};
struct Sample {float h,foam;};
struct Sea {
  Options o;
  Lattice grid;
  Hull hull;
  Boundary boundary;
  System system;
  std::vector<Marker> particles;
  std::vector<Vec> vel,old,weight;
  std::vector<unsigned char> occupancy,known;
  std::vector<Ballistic> air;
  std::vector<Sample> field;
  std::vector<float> topHeight;
  std::ofstream out,log;
  std::chrono::steady_clock::time_point start=std::chrono::steady_clock::now();
  float time=0,dt=0,maxVel=15.f;
  int step=0,through=0,collisions=0,above=0;
  uint32_t id=0;
  Sea(Options opts):o(opts),grid(o.spacing,o.quill),hull(o.path),boundary(grid,hull),system(grid,boundary){
    const int n=grid.size;
    vel.resize(n);old.resize(n);weight.resize(n);occupancy.resize(n);known.resize(n);
    field.resize(grid.x*grid.z);topHeight.resize(n);
    time=o.start;boundary.update(time);
    const int sx=grid.x,sy=int(std::ceil(-grid.origin.y*grid.inv)),sz=grid.z;
    particles.reserve(size_t(sx)*sy*sz*o.sub*o.sub*o.sub);
    // Stratified, decorrelated markers. Small initial irregularities break
    // symmetry without introducing wave energy before the animal arrives.
    for(int k=1;k<=sz;k++)for(int j=1;j<=sy;j++)for(int i=1;i<=sx;i++){
      Vec center=grid.center(i,j,k);
      for(int sub=0;sub<o.sub*o.sub*o.sub;sub++){
        uint32_t key=id*3+o.seed;
        Vec jitter={(sub%o.sub+.16f+.68f*random(key))/o.sub-.5f,
                    ((sub/o.sub)%o.sub+.16f+.68f*random(key+1))/o.sub-.5f,
                    (sub/o.sub/o.sub+.16f+.68f*random(key+2))/o.sub-.5f};
        Vec p=center+jitter*grid.h;
        id++;
        if(p.y>0)continue;
        if(boundary.sd[grid.index(p)]<.0f)continue;
        particles.push_back({p,{},id});
      }
    }
    out.open(o.name+".plume",std::ios::binary);
    log.open(o.name+".csv");
    if(!out.good()||!log.good())throw std::runtime_error("Failed to create fluid caches");
    // The long blade track requires a wider longitudinal coordinate.
    // Keep full submillimetre precision vertically and across the plume.
    const int32_t shape[5]={o.quill==3?0x47414553:0x46414553,grid.x,grid.y,grid.z,samples()};
    const float space[8]={grid.origin.x,grid.origin.y,grid.origin.z,grid.h,o.start,o.end,o.fps,float(o.keep)};
    out.write((char*)shape,sizeof(shape));out.write((char*)space,sizeof(space));
    log<<"index,time,steps,dt,iters,residual,markers,wet,active,above,foam,maxHeight,maxSpeed,collisions,elapsed\n";
    std::cout<<"Grid "<<grid.x<<" x "<<grid.y<<" x "<<grid.z<<"   particles "<<particles.size()<<"  estimated MiB "<<int((grid.size*99.+particles.capacity()*28.)/1048576)<<"\n"<<std::flush;
  }
  int samples()const {return 1+std::lround((o.end-o.start)*o.fps);}
  Vec gridPoint(Vec p) const {
    Vec q=(p-grid.origin)*grid.inv;
    return {std::clamp(q.x+.5f,.52f,grid.x+.498f),std::clamp(q.y+.5f,.52f,grid.y+.498f),std::clamp(q.z+.5f,.52f,grid.z+.498f)};
  }
  template<int d> void splat(Vec pos,float value){
    const FaceWeights t(grid,pos,d);
    const float l=1.f-t.a,m=1.f-t.b,n=1.f-t.c;
    const auto pair=[&](int idx,float f){
      const float w0=l*f,w1=t.a*f;
      weight[idx][d]+=w0;weight[idx+1][d]+=w1;
      vel[idx][d]+=w0*value;vel[idx+1][d]+=w1*value;
    };
    pair(t.i,m*n);pair(t.i+grid.w,t.b*n);pair(t.i+grid.row,m*t.c);pair(t.i+grid.row+grid.w,t.b*t.c);
  }
  template<int d> float read(const std::vector<Vec> &field,Vec pos)const {
    FaceWeights w(grid,pos,d);
    const auto row=[&](int k){return mix(field[k][d],field[k+1][d],w.a);};
    const auto xy=[&](int k){return mix(row(k),row(k+grid.w),w.b);};
    return mix(xy(w.i),xy(w.i+grid.row),w.c);
  }
  Vec gather(const std::vector<Vec>& f,Vec p)const{return {read<0>(f,p),read<1>(f,p),read<2>(f,p)};}
  // The extrapolation stencil is evaluated on *faces*. A shared cell validity
  // mask would wrongly assign air velocities to one of the tangential faces.
  void extend(std::vector<Vec> &v, int layers) {
    auto &phase=system.phase;
    const int w=grid.w,row=grid.row;
    std::vector<int> edges,next;
    edges.reserve(grid.x*grid.z*4);next.reserve(edges.capacity());
    for(int axis=0;axis<3;axis++){
      std::fill(known.begin(),known.end(),0);
      const int stride=grid.stride[axis];
      edges.clear();
      for(int n:system.wet){
        known[n]=1;known[n+stride]=1;
      }
      for(const int n:boundary.band)if(phase[n]==BODY){
        known[n]=known[n+stride]=1;
      }
      const auto candidates=[&](int n,std::vector<int>& list){
        for(int a:{-1,1,-w,w,-row,row}){
          const int m=n+a;
          if(m<row||m>=grid.size-row||known[m])continue;
          int yz=m%row;
          if(yz<w||yz>=row-w||phase[m]==WALL)continue;
          known[m]=254;list.push_back(m);
        }
      };
      for(int n:system.wet){
        if(phase[n-1]==AIR||phase[n+1]==AIR||phase[n-w]==AIR||phase[n+w]==AIR||phase[n-row]==AIR||phase[n+row]==AIR){
          candidates(n,edges);candidates(n+stride,edges);
        }
      }
      for(int pass=0;pass<layers;pass++){
        for(int n:edges){
          float sum=0;int count=0;
          for(int a:{-1,1,-w,w,-row,row})if(known[n+a]==1){sum+=v[n+a][axis];++count;}
          if(count)v[n][axis]=sum/count;
        }
        if(pass==layers-1)break;
        for(int n:edges)known[n]=1;
        next.clear();
        for(int n:edges)candidates(n,next);
        edges.swap(next);
      }
    }
  }
  bool inside(Vec p)const {
    return p.y<grid.origin.y+(grid.y-.62f)*grid.h&&p.x>grid.origin.x&&p.x<grid.origin.x+grid.x*grid.h&&p.z>grid.origin.z&&p.z<grid.origin.z+grid.z*grid.h;
  }
  void deposit(){
    std::fill(vel.begin(),vel.end(),Vec{});
    std::fill(weight.begin(),weight.end(),Vec{});
    std::fill(occupancy.begin(),occupancy.end(),0);
    for(const auto& marker:particles){
      if(!inside(marker.p))continue;
      const int n=grid.index(marker.p);
      if(occupancy[n]<255)occupancy[n]++;
      const Vec p=gridPoint(marker.p);
      splat<0>(p,marker.v.x);splat<1>(p,marker.v.y);splat<2>(p,marker.v.z);
    }
    system.classify(occupancy);
    for(int n=0;n<grid.size;n++){
      for(int a=0;a<3;a++){
        float w=weight[n][a];
        if(w>1.e-7f)vel[n][a]/=w;
      }
    }
    extend(vel,1);
    old=vel;
    for(int n=0;n<grid.size;n++)vel[n].y-=o.g*dt;
    // The lower boundary is deep water, not a free surface. Supply its
    // hydrostatic head so gravity alone cannot drain the cuboid.
    float head=(std::round(-grid.origin.y*grid.inv)+1.f)*o.g*dt;
    for(int k=1;k<=grid.z;k++)for(int i=1;i<=grid.x;i++)vel[grid.index(i,1,k)].y+=head;
    if(o.tension>0)capillary(vel,system,occupancy,o.tension,dt);
    system.setObstacles(vel);
    system.define(vel,occupancy,o.relax);
    system.solve(o.maxIter,o.tol);
    system.enforce(vel);
    extend(vel,2);
    for(int n=0;n<grid.size;n++)old[n]=vel[n]-old[n];
  }
  void update(){
    const Vec origin=grid.origin;
    const Vec maximum=origin+Vec{float(grid.x),float(grid.y),float(grid.z)}*grid.h;
    const auto wall=[&](float& x,float& v,float lo,float hi){
      if(x<lo){x=lo+.05f*grid.h;v=max(.0f,v);}
      if(x>hi){x=hi-.05f*grid.h;v=min(.0f,v);}
    };
    const float side=.25f*grid.h;
    maxVel=0;above=0;collisions=0;
    // Move the rigid boundary to the end of the time step. A marker cannot
    // be overtaken by an advancing pectoral between samples.
    boundary.update(time+dt);
    for(auto &a:particles){
      Vec position=a.p;
      unsigned int coverage=0;
      if(inside(position)){
        if(o.wind>0 && position.y>.12f)coverage=occupancy[grid.index(position)];
        Vec p=gridPoint(position);
        Vec pic=gather(vel,p);
        Vec delta=gather(old,p);
        Vec flip=a.v+delta;
        a.v=mix(pic,flip,o.ratio);
        Vec midpoint=gridPoint(position+pic*(dt*.5f));
        Vec middle=gather(vel,midpoint);
        a.p+=mix(middle,a.v,.066f)*dt;
      }else{
        a.v.y-=o.g*dt;
        a.p+=a.v*dt;
      }
      float edge=max(abs(a.p.z)*.1f,(abs(a.p.x-3.f)-3.f)*.1f);
      if(o.quill)edge=max(abs(a.p.z)/5.28f,abs(a.p.x-2.4f)/12.f);
      if(o.quill==2)edge=max(abs(a.p.z)/3.52f,abs(a.p.x-13.28f)/21.6f);
      if(o.quill==3)edge=max(abs(a.p.z)/3.52f,abs(a.p.x-21.76f)/30.08f);
      float air=smooth(a.p.y/1.12f);
      float sponge=smooth((edge-.745f)*3.92f)*(1.f-air);
      a.v*=max(.01f,1.f-dt*(sponge*2.4f+.024f+.144f*air));
      // In a thin spray the frontal area per unit mass rises. Use a
      // semi-implicit quadratic drag with a local volume-fraction gate.
      if(o.wind>0&&a.p.y>.15f&&coverage<6){
        float exposed=1.-smooth((float(coverage)-1.)*.2f);
        float height=smooth((a.p.y-.15f)*1.26f);
        float beta=exposed*height*o.wind;
        a.v*=1.f/(1.f+dt*beta*a.v.length());
      }
      bool in=inside(a.p);
      if(in && boundary.collide(a.p,a.v,o.drag))collisions++;
      if(a.p.y<(o.quill?.095f:.47f) && in) {
        wall(a.p.x,a.v.x,origin.x+side,maximum.x-side);
        wall(a.p.z,a.v.z,origin.z+side,maximum.z-side);
      }
      if(a.p.y<origin.y+side&&in){a.p.y=origin.y+side;a.v.y=max(0.f,a.v.y);}
      if(a.p.y>.4f)above++;
      // A FLIP outlier that left all neighbouring particles is treated as
      // spray. The upper speed bound is well above the fastest point on the rig.
      a.v=a.v.limited(34.f);
      maxVel=max(maxVel,a.v.length2());
    }
    maxVel=sqrtf(maxVel);
    if(!std::isfinite(maxVel))throw std::runtime_error("Nonfinite velocity");
  }
  void integrate(float to){
    while(time<to-1.e-6f){
      dt=min({to-time,o.cfl*grid.h/max(maxVel,time<1.43f?16.1f:7.5f),.0166f});
      if(to-time<dt*1.35f && to-time>dt)dt=(to-time)*.5f;
      deposit();update();time+=dt;step++;
    }
  }
  void store(int number){
    // Surface cache: top of the connected water column. Tracers above detached
    // sheets are kept separately with stable IDs for subframe interpolation.
    std::fill(topHeight.begin(),topHeight.end(),-1000.f);
    std::fill(occupancy.begin(),occupancy.end(),0);
    std::fill(field.begin(),field.end(),Sample{-3.f,0.f});
    air.clear();
    float maxY=-100.f,maxF=0.f;
    for(const auto& a:particles){
      maxY=max(maxY,a.p.y);
      if(!inside(a.p))continue;
      int n=grid.index(a.p);
      if(occupancy[n]<255)occupancy[n]++;
      topHeight[n]=max(topHeight[n],a.p.y);
    }
    for(int k=1;k<=grid.z;k++)for(int i=1;i<=grid.x;i++){
      Sample &m=field[(k-1)*grid.x+(i-1)];
      int gap=0;
      for(int j=1;j<=grid.y;j++){
        int n=grid.index(i,j,k);
        const float y=grid.origin.y+(j-.5f)*grid.h;
        if(occupancy[n]>=2){
          m.h=max(m.h,topHeight[n]+.069f*grid.h);
          if(y>-.6f){
            float speed=vel[n].length();
            m.foam=max(m.foam,unit((speed-.98f)*.143f));
          }
          gap=0;
        }else if(boundary.sd[n]<grid.h*.31f&&y<.07f){m.h=max(m.h,min(y,.0f));gap=0;}
        else if(++gap>1)break;
      }
      maxF=max(maxF,m.h);
    }
    for(const auto& a:particles){
      if(a.p.y<-.3f||scramble(a.id)%o.keep!=0)continue;
      int i=std::clamp(int((a.p.x-grid.origin.x)*grid.inv),0,grid.x-1);
      int k=std::clamp(int((a.p.z-grid.origin.z)*grid.inv),0,grid.z-1);
      const auto &m=field[k*grid.x+i];
      if(a.p.y<.023f && a.v.length2()<2.2f && m.foam<.19f)continue;
      auto quant=[](float x){return int16_t(std::clamp(int(std::round(x*1024.f)),-32766,32766));};
      air.push_back({a.id,quant(o.quill==3?.25f*a.p.x:a.p.x),quant(a.p.y),quant(a.p.z),uint16_t(min(65535.f,a.v.length()*1024.f))});
    }
    uint32_t count=uint32_t(air.size());
    out.write((char*)&count,4);
    out.write((char*)field.data(),field.size()*sizeof(Sample));
    out.write((char*)air.data(),air.size()*sizeof(Ballistic));
    double seconds=std::chrono::duration<double>(std::chrono::steady_clock::now()-start).count();
    log<<number<<","<<time<<","<<step<<","<<dt<<","<<system.iters<<","<<system.ratio<<","<<particles.size()<<","<<system.wet.size()<<","<<count<<","<<above<<","<<maxF<<","<<maxY<<","<<maxVel<<","<<collisions<<","<<seconds<<"\n";
    log.flush();
    if(number%4==0||number==samples()-1){
      out.flush();
      if(!out.good())throw std::runtime_error("Fluid output was interrupted");
      std::printf("%4d/%4d   t=%6.3f   %6d steps    peak %6.2f m    airborne %6d    %6.1f s\n",number,samples()-1,time,step,maxY,above,seconds);
      std::fflush(stdout);
    }
  }
  void run(){
    for(int frame=0;frame<samples();frame++){
      integrate(mix(o.start,o.end,float(frame)/(samples()-1)));
      store(frame);
    }
  }
};
} // namespace sea
