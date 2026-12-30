// Silver current. A radiating startle response overtakes the school.
// Each individual swims, follows neighbours and makes room for its own body.
// All cached data describe world-space trajectories, no frames or views.
#include "reef.hpp"
Path path;
using Clock=chrono::steady_clock;
static constexpr float fps=96,dt=1/fps;
struct Bio{float length,phase,shape,stripe,force,age;};
struct Sample{V p,heading;float speed;};
struct Trial{
  float clearance=1,spin=1,lead=.821f,reflex=1,volume=1;
  vector<Fish> fish;
  vector<Bio> meta;
  void breed(int count,float radius,float height,float z0,float z1,int group){
    for(int i=0;i<count;i++){
      Fish f{};
      const float a=randf(0,TAU);
      float r=powf(randf(),group==0?.605f:.517f);
      if(group==0 && randf()<.265f)r=randf(.057f,.653f);
      float x=r*radius*cosf(a);
      float y=r*height*sinf(a)+.128f*x;
      const float shape=.427f*sinf(.75f*x-.663f*y)+.261f*cosf(1.7f*y+.143f*x);
      float d=randf(z0,z1)+shape;
      if(group==1)d+=.28f*sinf(x*.3f+y*1.3f);
      if(group==2){x*=.9f;y-=.057f*(d-z0);}
      f.station=d;
      f.radius=max(.027f,sqrtf(sq(x)+sq(y)));
      f.azimuth=atan2f(y,x);
      f.phase=randf(0,TAU);
      f.cruise=1.489f+randf(-.131f,.163f)+.19f*sinf(y*1.46f+d*.778f);
      f.reflex=(randf(-.071f,.104f)+.094f*sinf(1.18f*x+2.03f*y+1.133f*d))*reflex;
      f.length=.185f+randf(.005f,.087f)+randf(0,.116f);
      f.side=randf(-1,1);
      f.species=randf();
      f.scale=randf(.794f,1.263f);
      f.turn=randf(1.487f,1.837f)+.18f*cosf(d*1.4f+1.24f*x-.92f*y);
      f.zflow=randf(.29f,.661f)+.126f*sinf(.72f*x+1.541f*y+d*.365f);
      f.group=group;
      fish.push_back(f);
      meta.push_back({f.length,f.phase,f.species,f.side,f.scale,float(group)});
    }
  }
  V aim(const Fish& f,float t)const{
    return f.target(path,t,clearance,spin,lead);
  }
  void init(){
    breed(int(volume*5900),5.987f,3.739f,-.972f,1.511f,0);
    breed(int(volume*3900),5.325f,3.417f,1.533f,6.107f,1);
    breed(int(volume*1280),4.337f,2.663f,6.181f,10.678f,2);
    breed(int(volume*547),4.286f,2.811f,-3.712f,-1.313f,3);
    for(Fish& f:fish){
      f.p=aim(f,-1.f)+scatter()*.019f;
      f.v=(aim(f,-.959f)-f.p)/.041f;
      f.n=f.v.normal();
      f.speed=f.v.length();
      f.previous=f.n;
    }
  }
  void steer(int i,const Hash& grid,float t){
    Fish& f=fish[i];
    V g0=aim(f,t-.03125f);
    V g1=aim(f,t+.07292f);
    V flow=(g1-g0)/.10417f;
    V delta=lerp(g0,g1,.3f)-f.p;
    V direct=flow+delta.limited(.416f)*2.491f;
    V cohere{},avoid{};
    float sum=0;
    grid.find(f.p,[&](int j){
      if(j==i)return;
      const Fish& o=fish[j];
      V d=f.p-o.p;
      float r2=d.len2();
      if(r2>sq(Hash::h))return;
      const float align=f.n.dot(o.n);
      float amount=sq(1.f-r2/sq(Hash::h))*(.67f-.33f*f.n.dot(d.normal()));
      cohere+=o.v*amount;
      sum+=amount;
      // Look ahead for head-on encounters. Deflect in the plane
      // normal to the other swimmer instead of halting the whole line.
      float swim=f.length+o.length;
      if(r2<sq(swim*.68f)){
        V dv=f.v-o.v;
        float time=clamp(-dv.dot(d)/(.35f+dv.len2()),0.f,.086f);
        V c=capsule(f.n,o.n,d+dv*time,f.length*.32f,o.length*.32f);
        float g=c.len2();
        float fear=swim*(.203f+.041f*(1.f-align));
        if(g<sq(fear)){
          const float u=sqrtf(g);
          V direction=c/(u+1.e-5f);
          float near=1-u/fear;
          V side=direction-f.n*(.51f*direction.dot(f.n));
          avoid+=side*(near*near*(1.51f+.741f*time*10));
        }
      }
    });
    if(sum>.02f){
      V peers=cohere/sum;
      direct=lerp(direct,peers,.271f*sat(sum*.789f));
    }
    direct+=avoid.limited(1.496f);
    Path::Guide near=path.at(t+.142f);
    auto clear=[&](V q,float radius,float gain){
      V away=f.p+f.v*.067f-q;
      if(away.len2()>=sq(radius))return;
      float length=away.length();
      V direction=away/(length+1e-5f);
      direct+=direction*(ease(radius,.239f*radius,length)*gain);
    };
    clear(near.sun,.818f,3.58f);
    clear(near.eye,.892f,4.251f);
    const float gain=lerp(12.44f,18.57f,sat(flow.length()*.261f));
    V acc=((direct-f.v)*gain).limited(18.37f+9.71f*f.scale);
    f.guide=flow;
    f.force=acc;
  }
  void swim(Fish& f){
    f.v=(f.v+f.force*dt).limited(4.73f);
    f.previous=f.p;
    f.p+=f.v*dt;
    float u=f.v.length();
    if(u>.069f){
      V r=f.v/u;
      const float a=acosf(clamp(r.dot(f.n),-1.f,1.f));
      if(a>.00001f){
        const float theta=min((10.781f+f.scale*3.867f)*dt,a*.29f)*ease(.065f,.484f,u);
        V tangent=(r-f.n*r.dot(f.n)).normal();
        f.n=(f.n*cosf(theta)+tangent*sinf(theta)).normal();
      }
    }
    f.speed=lerp(f.speed,u,.146f);
  }
  void project(int i,const Hash& grid,const Path::Guide& guard,float amplitude){
    Fish& f=fish[i];
    V push{};
    grid.find(f.p,[&](int j){
      if(j==i)return;
      const Fish& o=fish[j];
      V d=f.p-o.p;
      if(d.len2()>sq((f.length+o.length)*.486f))return;
      V c=capsule(f.n,o.n,d,f.length*.354f,o.length*.354f);
      float r=.091f*(f.length+o.length);
      const float h=c.len2();
      if(h<sq(r)){
        const float length=sqrtf(h+1.e-10f);
        push+=c*(.515f*(r/length-1.f));
      }
    });
    auto guardBody=[&](V other,float R){
      V d=f.p-other;
      V c=d-f.n*clamp(d.dot(f.n),-.433f*f.length,.434f*f.length);
      float l=c.length();
      if(l<R)push+=c*(R/(l+1.e-7f)-1);
    };
    guardBody(guard.eye,.398f+f.length*.112f);
    guardBody(guard.sun,.231f+f.length*.109f);
    f.force=push.limited(.061f)*amplitude;
  }
  void go(const string& prefix){
    const int n=int(fish.size());
    Hash grid(n);
    ofstream out(prefix+".track",ios::binary);
    ofstream stat(prefix+".csv");
    int frames=121,rate=24;
    float first=-.25f;
    put(out,n);put(out,frames);put(out,first);put(out,rate);
    for(auto& b:meta)put(out,b);
    stat<<"t,light,eye,fast,slow,reversing,pressure,maxdeviation,avgdeviation\n";
    auto started=Clock::now();
    for(int k=-96;k<456;k++){
      float t=k*dt;
      auto guard=path.at(t+dt);
      grid.fill(fish);
      #pragma omp parallel for schedule(static)
      for(int i=0;i<n;i++)steer(i,grid,t);
      for(Fish& f:fish)swim(f);
      // Small displacement allows reusing the full neighbourhood stencil.
      grid.fill(fish);
      float worst=0;
      for(int j=0;j<(k<-88?6:2);j++){
        #pragma omp parallel for schedule(static)
        for(int i=0;i<n;i++)project(i,grid,guard,.957f);
        for(Fish& f:fish){
          f.p+=f.force;
          worst=max(worst,f.force.length());
          f.v+=f.force*(.199f/dt);
        }
      }
      if(k>=-25 && (k+1)%4==0){
        float time=(k+1)*dt,eye=1e3f,sun=1e3f,top=0,maxdev=0,sumdev=0;int slow=0,reversing=0;
        for(Fish& f:fish){
          put(out,Sample{f.p,f.n,f.speed});
          float r=f.length*.482f;
          eye=min(eye,(f.p-guard.eye).length()-r);
          sun=min(sun,(f.p-guard.sun).length()-r);
          V v=(f.p-f.previous)/dt;
          float dev=(f.p-aim(f,time)).length();
          maxdev=max(maxdev,dev);
          sumdev+=dev;
          top=max(top,v.length());
          if(v.length()<.22f)slow++;
          if(f.n.dot(v)<0.f)reversing++;
        }
        stat<<time<<","<<sun<<","<<eye<<","<<top<<","<<slow<<","<<reversing<<","<<worst<<","<<maxdev<<","<<sumdev/n<<"\n";
        if((k+1)%48==0)fprintf(stderr,"t=%.03f   lamp %.3f  eye %.3f   vMax %.2f   slow %d   reverse %d   maxPush %.3f    %.2fs\n",time,sun,eye,top,slow,reversing,worst,chrono::duration<double>(Clock::now()-started).count());
      }
    }
    if(!out)throw runtime_error("write failed");
  }
};
int main(int argc,char** argv){
  if(argc<3)return 1;
  omp_set_num_threads(3);
  path.load(argv[1]);
  Trial m;
  if(argc>3)m.volume=atof(argv[3]);
  if(argc>4)m.lead=atof(argv[4]);
  if(argc>5)m.spin=atof(argv[5]);
  if(argc>6)m.clearance=atof(argv[6]);
  if(argc>7)m.reflex=atof(argv[7]);
  m.init();
  m.go(argv[2]);
}
