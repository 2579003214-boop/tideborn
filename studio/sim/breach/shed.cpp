#include "openair.hpp"
#include <chrono>

namespace sea {
struct Record {uint32_t id;int16_t x,y,z;uint16_t speed;};
struct Track {uint32_t id;Vec p,velocity;};
static_assert(sizeof(Record)==12);
Record packet(uint32_t id,Vec p,float s){
  auto quant=[](float u){return (int16_t)std::clamp(lroundf(u*512.f),-32767l,32767l);};
  return {id,quant(p.x),quant(p.y),quant(p.z),(uint16_t)std::clamp(lroundf(s*1024.f),0l,65535l)};
}
void simulate(std::string source,std::string target,std::string hull,int keep,int last){
  std::ifstream actual(source+".plume",std::ios::binary);
  std::ofstream out(target,std::ios::binary);
  int meta[5];float bounds[8];
  if(!actual.read((char*)meta,20)||!actual.read((char*)bounds,32)||meta[0]!=0x46414553||!out.good())
    throw std::runtime_error("Cannot open water cache");
  float begin=bounds[4],end=bounds[5],h=bounds[3],dt=(end-begin)/(meta[4]-1);
  float dx=.5f*h*cbrtf(bounds[7]*keep);
  int samples=min(meta[4],last+1);
  int head[4]={0x33524941,samples,keep,512};
  out.write((char*)head,16);
  Jet jet(hull,dx);
  std::vector<Track> old,next;
  std::vector<Record> sourceData,emit;
  int sub=max(3,(int)std::ceil(dt*11.74f/(.52f*dx)));
  auto timer=std::chrono::steady_clock::now();
  for(int j=0;j<samples;j++){
    uint32_t n;
    if(!actual.read((char*)&n,4)||n>10000000)throw std::runtime_error("Missing frame");
    actual.seekg(8LL*meta[1]*meta[3],std::ios::cur);
    sourceData.resize(n);
    if(!actual.read((char*)sourceData.data(),12LL*n))throw std::runtime_error("Truncated input");
    float time=begin+j*dt;
    float step=dt/sub;
    if(j>0)for(int s=0;s<sub;s++)jet.advance(time-dt+s*step,step);
    next.clear();emit.clear();
    size_t k=0;
    for(auto &r:sourceData){
      if(keep>1&&scramble(r.id)%keep!=0u)continue;
      if(jet.captured.count(r.id))continue;
      Vec p=Vec{float(r.x),float(r.y),float(r.z)}/1024.f;
      while(k<old.size()&&old[k].id<r.id)k++;
      float speed=r.speed/1024.f;
      bool have=k<old.size()&&old[k].id==r.id;
      Vec v{};
      if(have){
        Vec d=(p-old[k].p)/dt;
        v=d+(d-old[k].velocity)*.356f;
        next.push_back({r.id,p,d});
      }else next.push_back({r.id,p,v});
      if(have&&jet.releases(p,time)){
        if(v.length2()>.04f)v=mix(v,v.normalized()*speed,.236f);
        jet.add(p,v,r.id);
      }else{
        emit.push_back(packet(r.id,p,speed));
      }
    }
    old.swap(next);
    int wall=0;
    float ceiling=0.f,maxSpeed=0.;
    for(const auto &a:jet.points){
      Vec p=a.p;float rate=a.v.length();
      if(!std::isfinite(p.x+p.y+p.z+rate))throw std::runtime_error("Nonfinite aerial parcel");
      if(abs(p.x-15.95f)<.1f&&p.y>4.f)wall++;
      maxSpeed=max(maxSpeed,rate);
      ceiling=max(ceiling,p.y);
      emit.push_back(packet(a.id,p,rate));
    }
    uint32_t count=uint32_t(emit.size());
    out.write((char*)&count,4);out.write((char*)emit.data(),12LL*count);
    if(!out.good())throw std::runtime_error("Could not write air cache");
    if((j%16==0&&j>=48)||j+1==samples){
      double t=std::chrono::duration<double>(std::chrono::steady_clock::now()-timer).count();
      std::printf("step %3d  t %5.3f s   N %6u / %6u   at wall %4d   top %5.2f   vmax %5.2f   %6.2f s\n",
                 j,time,unsigned(jet.points.size()),count,wall,ceiling,maxSpeed,t);
      std::fflush(stdout);
    }
  }
  out.close();
  std::cout<<jet.captured.size()<<" transferred, "<<jet.steps<<" substeps, "
           <<jet.contacts<<" contacts, max overlap "<<jet.maxPush<<" m\n";
}
} // namespace sea
int main(int argc,char**argv){
  try{
    if(argc<5)throw std::runtime_error("shed <plume-stem> <out.rain> <flight.hull> <decimation> [last-frame]");
    sea::simulate(argv[1],argv[2],argv[3],std::max(1,atoi(argv[4])),argc>5?atoi(argv[5]):4000);
  }catch(const std::exception &e){std::cerr<<e.what()<<'\n';return 1;}
}
