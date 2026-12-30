// Maritime convection for the two appearances of the same inlet. This is
// a buoyant vapour/condensate calculation, not a cache of screen images.
// Units are chosen for art direction. It is not a meteorological forecast.
#include "lattice.hpp"
#include <iomanip>
#ifdef _OPENMP
#include <omp.h>
#endif

namespace sky {
struct Config{
  int n=96,seed=79314,cycles=1,threads=2;
  float until=174.f,dt=.82f,start=45.f,spacing=24.f;
  float moisture=1.f, heat=1.f, up=1.f, mixing=1.f, wind=1.f, fold=0.f, cap=.71f;
  std::string out="qa/tmp/weather/advection";
};
enum Component : int { U=0,V=1,W=2,T=3,Q=4,C=5 };
using Cell=std::array<float,6>;
using State=std::vector<Cell>;
struct Weights {
  float a,b,c;
  int idx;
  Weights(const Grid &g,float x,float y,float z) {
    if(x<.5f)x+=g.x;if(x>g.x+.5f)x-=g.x;
    if(z<.5f)z+=g.z;if(z>g.z+.5f)z-=g.z;
    y=std::clamp(y,.5f,g.y+.5f);
    const int i=int(x),j=int(y),k=int(z);
    a=x-i;b=y-j;c=z-k;
    idx=g.at(i,j,k);
  }
  void sample(const Grid &g,const State &s,Cell &out)const{
    const Cell &a0=s[idx],&a1=s[idx+1],&c0=s[idx+g.w],&c1=s[idx+g.w+1];
    int next=idx+g.stride;
    const Cell &d0=s[next],&d1=s[next+1],&e0=s[next+g.w],&e1=s[next+g.w+1];
    for(int l=0;l<6;l++)
      out[l]=mix(mix(mix(a0[l],a1[l],a),mix(c0[l],c1[l],a),c),
                 mix(mix(d0[l],d1[l],a),mix(e0[l],e1[l],a),c),b);
  }
};
struct Source {float patch,heat,cap,pulse;};
struct Convection{
  Config cfg;
  Grid g;
  Pressure pressure;
  State state,advected,work;
  std::vector<Source> column;
  std::ofstream log;
  float time=0,dt=0,h=1.f,peak=1.f,ratio=0;
  int steps=0;
  std::chrono::steady_clock::time_point epoch=std::chrono::steady_clock::now();
  Convection(Config c):cfg(c),g(c.n,c.n*3/8,c.n),pressure(g),state(g.size),advected(g.size),
    work(g.size),column(g.stride),log(c.out+".csv"){
    if(!log)throw std::runtime_error("Cannot open cloud log");
    log<<"index,t,steps,liquid,coverage,optical,base,p90,peak,waterMax,speed,divError,elapsed\n";
    h=128.f/c.n;
    seed();
  }
  void walls(State &s)const{
    g.boundary(s);
    for(int i=0;i<g.stride;i++){
      s[i][V]=-s[i+2*g.stride][V];s[i+g.stride][V]=0;
      s[i+(g.y+1)*g.stride][V]=0.f;
    }
  }
  float windX(float y)const{return (.116f+.212f*y+.165f*smooth(2.f*y-.52f))*cfg.wind;}
  float windZ(float y)const{return (.058f-.159f*y)*cfg.wind;}
  float humidity(float y)const{return .594f-.424f*y;}
  void seed(){
    const uint32_t seed=cfg.seed;
    for(int k=1;k<=g.z;k++)for(int i=1;i<=g.x;i++){
      float x=(i-.5f)/g.x,z=(k-.5f)/g.z;
      float sw=fbm(x,.741f,z,2,4,seed)-.5f;
      float cross=fbm(x,.173f,z,3,4,seed+21)-.5f;
      float bank=fbm(x+cross*.167f,.347f,z+sw*.311f,3,5,seed+17);
      float heat=fbm(x,.428f,z,8,4,seed+4);
      float patch=mask(.372f,.694f,bank*.75f+heat*.25f+.31f*sw);
      float roll=fbm(x,.317f,z,2,4,seed+356)-.5f;
      float cap=cfg.cap+.227f*roll+.061f*cross;
      column[g.at(i,0,k)]={patch,heat,cap,6.2832f*(.27f+2.f*cross+sw)};
    }
    g.visit([&](int i,int j,int k,int idx){
      float x=(i-.5f)/g.x,y=(j-.5f)/g.y,z=(k-.5f)/g.z;
      const auto cell=column[g.at(i,0,k)];
      float heat=fbm(x,.375f*y,z,9,4,seed+645);
      float eddy=value(x,.375f*y,z,14,seed+38)-.5f;
      float envelope=mask(.39f,.07f,y)*mask(.0f,.033f,y);
      float charge=envelope*unit(.72f*cell.patch+.53f*(heat-.423f));
      Cell &p=state[idx];
      p[U]=windX(y)+.126f*eddy;
      p[W]=windZ(y)+.117f*(heat-.5f);
      p[V]=(.216f*charge+.101f*eddy)*mask(.84f,.18f,y);
      p[T]=(.539f*charge+.027f*eddy)*cfg.heat;
      p[Q]=humidity(y)+.395f*charge*cfg.moisture;
      p[C]=0.f;
    });
    walls(state);
  }
  void move(){
    float a=.5f*dt/h;
    auto lookup=[&](int i,int j,int k,int idx,float dt){
      float x=i-dt*(state[idx][U]+state[idx+1][U]);
      float y=j-dt*(state[idx][V]+state[idx+g.stride][V]);
      float z=k-dt*(state[idx][W]+state[idx+g.w][W]);
      return Weights(g,x,y,z);
    };
    g.visit([&](int i,int j,int k,int idx){
      lookup(i,j,k,idx,a).sample(g,state,advected[idx]);
    });
    walls(advected);
    // Limited MacCormack transport. The extremum test is applied to each
    // physical scalar independently to avoid creating water in a dry cell.
    g.visit([&](int i,int j,int k,int idx){
      Cell back;
      lookup(i,j,k,idx,-a).sample(g,advected,back);
      Cell &out=work[idx];
      const Cell &center=state[idx],&newVal=advected[idx];
      const Cell &a0=state[idx-1],&a1=state[idx+1],&z0=state[idx-g.w],&z1=state[idx+g.w];
      const Cell &b0=state[idx-g.stride],&b1=state[idx+g.stride];
      for(int l=0;l<6;l++){
        float low=min(min(a0[l],a1[l]),min(min(z0[l],z1[l]),min(b0[l],b1[l])));
        float high=max(max(a0[l],a1[l]),max(max(z0[l],z1[l]),max(b0[l],b1[l])));
        float delta=.477f*(center[l]-back[l]);
        float revised=newVal[l]+delta;
        out[l]=std::clamp(revised,min(newVal[l],min(low,center[l])),max(newVal[l],max(high,center[l])));
      }
    });
    state.swap(work);
  }
  void condense(){
    const float seconds=time,step=dt;
    const float w0=std::sin(seconds*.081f),w1=std::cos(seconds*.081f);
    g.visit([&](int i,int j,int k,int idx){
      Cell &b=state[idx];
      const Source source=column[g.at(i,0,k)];
      const float y=(j-.5f)/g.y;
      float moist=b[Q],liquid=b[C],temp=b[T];
      const float stable=max(.0f,y-source.cap);
      const float mixed=mask(.02f,.19f,stable);
      const float ambient=humidity(y);
      float heater=mask(.217f,.086f,y)*mask(.009f,.044f,y);
      if(heater>.0001f) {
        float pulse=.5f+.5f*(w0*std::cos(source.pulse)+w1*std::sin(source.pulse));
        float fluct=.77f+.23f*pulse;
        float cover=source.patch*fluct;
        float sourceT=cfg.heat*(.07f+.474f*cover+.13f*(source.heat-.5f));
        float sourceQ=ambient+cfg.moisture*(.057f+.366f*cover);
        temp+=heater*step*.177f*(sourceT-temp);
        moist+=heater*step*.221f*(sourceQ-moist);
      }
      // Falling pressure lowers the vapour capacity with altitude. Condensation
      // heats the parcel. A stable warm layer turns rising towers into an anvil.
      temp-=step*b[V]*(.0059f+.092f*mixed);
      float saturated=.972f-.806f*y+.193f*temp+.236f*mixed;
      const float supersaturation=moist-saturated;
      float phase=supersaturation>0?supersaturation*(1.f-std::exp(-1.11f*step)):
        -min(liquid,-supersaturation*(1.f-std::exp(-.31f*step)));
      moist-=phase;
      liquid=max(.0f,liquid+phase);
      temp+=phase*.667f;
      float entrain=step*cfg.mixing*(.00247f+.0162f*mixed);
      moist+=(ambient-moist)*entrain;
      temp*=1.f-1.38f*entrain;
      liquid*=1.f-.81f*entrain;
      float condensed=max(0.f,liquid-.203f)*.16f*step;
      liquid-=condensed;
      float buoyancy=cfg.up*(.064f*temp+.031f*(moist-ambient)-.088f*liquid);
      b[V]+=step*(buoyancy-.317f*stable-(.0081f+.177f*mixed)*b[V]);
      b[V]*=mask(1.016f,.95f,y);
      b[U]+=step*(windX(y)-b[U])*(.0078f+.026f*heater);
      b[W]+=step*(windZ(y)-b[W])*(.0066f+.020f*heater);
      b[T]=temp;b[Q]=moist;b[C]=liquid;
    });
    walls(state);
  }
  // Reinject a fraction of the curl lost to transport on a coarse lattice.
  // The projection that follows this step removes the divergent component.
  void confinement(){
    if(cfg.fold<=0.f)return;
    const int x=1,y=g.stride,z=g.w;
    g.visit([&](int,int,int,int n){
      const auto derivative=[&](int axis,int d){return .5f*(state[n+d][axis]-state[n-d][axis]);};
      Cell &p=work[n];
      p[0]=derivative(W,y)-derivative(V,z);
      p[1]=derivative(U,z)-derivative(W,x);
      p[2]=derivative(V,x)-derivative(U,y);
      p[3]=std::sqrt(sq(p[0])+sq(p[1])+sq(p[2]));
    });
    g.boundary(work);
    g.visit([&](int,int j,int,int n){
      const auto diff=[&](int d){return work[n+d][3]-work[n-d][3];};
      float a=diff(x),b=diff(y),c=diff(z);
      Cell &curl=work[n];
      float h=(j-.5f)/g.y;
      float amount=cfg.fold*dt*mask(.07f,.26f,h)*mask(.94f,.81f,h);
      float scale=amount/(std::sqrt(a*a+b*b+c*c)+.000097f);
      scale/=1.f+7.5f*curl[3]*curl[3];
      state[n][U]+=scale*(b*curl[2]-c*curl[1]);
      state[n][V]+=scale*(c*curl[0]-a*curl[2]);
      state[n][W]+=scale*(a*curl[1]-b*curl[0]);
    });
    walls(state);
  }
  void project(bool measure){
    g.visit([&](int,int,int,int i){
      const Cell &m=state[i];
      pressure.rhs[i]=state[i+1][U]+state[i+g.stride][V]+state[i+g.w][W]-m[U]-m[V]-m[W];
    });
    pressure.solve(cfg.cycles);
    if(measure)ratio=pressure.error();
    const auto &p=pressure.p;
    float maxV=0.f;
    #pragma omp parallel for collapse(2) schedule(static) reduction(max:maxV)
    for(int j=1;j<=g.y;j++)for(int k=1;k<=g.z;k++){
      for(int x=1;x<=g.x;x++){
        int i=g.at(x,j,k);
        Cell &b=state[i];
        b[U]-=p[i]-p[i-1];b[V]-=p[i]-p[i-g.stride];b[W]-=p[i]-p[i-g.w];
        maxV=max(maxV,sq(b[U])+sq(b[V])+sq(b[W]));
      }
    }
    walls(state);
    peak=std::sqrt(maxV);
  }
  void advance(float target){
    while(time<target-1.e-5f){
      dt=min({target-time,cfg.dt,h*.89f/max(peak,.01f)});
      if(target-time<1.28f*dt&&target-time>dt)dt=(target-time)*.5f;
      move();condense();confinement();project(time+dt>=target-1.e-5f);
      time+=dt;steps++;
      if(!(peak<32.f) || dt<.00001f)throw std::runtime_error("Unstable advection");
    }
  }
  void store(int index){
    const int dims[4]={g.x,g.y,g.z,index};
    std::string filename=cfg.out+"-"+std::to_string(index)+".weather";
    std::ofstream out(filename,std::ios::binary);
    if(!out)throw std::runtime_error("Cannot save cloud");
    out.write((char*)dims,sizeof(dims));out.write((char*)&time,4);
    std::vector<uint16_t> field(g.cells);
    std::vector<float> totalY(g.y),totalXZ(g.x*g.z);
    float waterMax=0.f,top=0.f;
    for(int j=1;j<=g.y;j++)for(int k=1;k<=g.z;k++)for(int i=1;i<=g.x;i++){
      float q=max(.0f,state[g.at(i,j,k)][C]);
      waterMax=max(waterMax,q);
      int p=(j-1)*g.x*g.z+(k-1)*g.x+i-1;
      field[p]=uint16_t(std::round(65535*unit(q/.30f)));
      totalY[j-1]+=q;totalXZ[(k-1)*g.x+i-1]+=q*h;
      if(q>.022f)top=(j-.5f)/g.y;
    }
    out.write((char*)field.data(),field.size()*2);
    float cloud=0.f,integral=.0f,water=0.f;
    for(float q:totalXZ){cloud+=q>.127f?1.f:0.f;integral+=q;}
    for(float q:totalY)water+=q;
    const auto point=[&](float v){
      float sum=0;
      for(int j=0;j<g.y;j++){sum+=totalY[j];if(sum>water*v)return (j+.5f)/g.y;}
      return 0.f;
    };
    double elapsed=std::chrono::duration<double>(std::chrono::steady_clock::now()-epoch).count();
    float coverage=cloud/(g.x*g.z);
    log<<index<<","<<time<<","<<steps<<","<<water/g.cells<<","<<coverage<<","<<integral/(g.x*g.z)<<","<<point(.12f)<<","<<point(.9f)<<","<<top<<","<<waterMax<<","<<peak<<","<<ratio<<","<<elapsed<<std::endl;
    std::printf("%d    t=%6.2f   %4d steps   cover %5.1f %%  peak %6.3f   speed %.3f   divergence %.5f   %6.2f s\n",
      index,time,steps,100*coverage,top,peak,ratio,elapsed);
    std::fflush(stdout);
  }
  void run(){
    int index=0;
    project(false);
    for(float target=cfg.start;target<cfg.until-.005f;target+=cfg.spacing){
      advance(target);store(index++);
    }
    advance(cfg.until);store(index);
  }
};
}

int main(int argc,char** argv) {
  sky::Config c;
  try{
    for(int i=1;i<argc;i++){
      std::string kv=argv[i];size_t pos=kv.find('=');
      if(pos==kv.npos)throw std::runtime_error("Expected key=value");
      auto name=kv.substr(0,pos),value=kv.substr(pos+1);
      if(name=="n")c.n=std::stoi(value);
      else if(name=="threads")c.threads=std::stoi(value);
      else if(name=="cycles")c.cycles=std::stoi(value);
      else if(name=="seed")c.seed=std::stoi(value);
      else if(name=="end")c.until=std::stof(value);
      else if(name=="start")c.start=std::stof(value);
      else if(name=="spacing")c.spacing=std::stof(value);
      else if(name=="heat")c.heat=std::stof(value);
      else if(name=="moist")c.moisture=std::stof(value);
      else if(name=="mix")c.mixing=std::stof(value);
      else if(name=="wind")c.wind=std::stof(value);
      else if(name=="up")c.up=std::stof(value);
      else if(name=="cap")c.cap=std::stof(value);
      else if(name=="fold")c.fold=std::stof(value);
      else if(name=="out")c.out=value;
      else throw std::runtime_error("Unsupported option: "+name);
    }
    if(c.n<32||c.n>512||c.n%16||c.threads<1||c.spacing<=0.f||c.until<=0.f||c.until<c.start)throw std::runtime_error("Check weather settings");
    #ifdef _OPENMP
    omp_set_num_threads(c.threads);
    #endif
    sky::Convection(c).run();
  }catch(std::exception &e){
    std::cerr<<e.what()<<"\n";return 1;
  }
}
