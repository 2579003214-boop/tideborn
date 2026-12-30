// A fish can feel the squeeze of the water before contact. Predict the
// closest blade and let the shoal bend, regrouping around the far side.
#include "../shoal/reef.hpp"
using Clock=chrono::steady_clock;
constexpr float dt=1.f/96;
struct Lens{V eye,orbit,snout;};
struct Capsule{V a,b;float r;};
struct Skin{
  Lens lens;
  vector<Capsule> panel;
};
struct Bio{float length,phase,shape,stripe,force,age;};
struct Sample{V p,heading;float speed;};
struct Feature{V segment,offset;float gap;int id;};
struct Jelly{
  int n,hz,first,k;
  vector<Skin> frames;
  Jelly(const string& path){
    ifstream a(path+".stage",ios::binary);
    auto read=[&](auto& x){a.read((char*)&x,sizeof(x));};
    read(n);read(hz);read(first);read(k);
    if(!a||k!=140||hz!=96||n<724)throw runtime_error("invalid studio track");
    frames.resize(n);
    for(auto& f:frames){
      read(f.lens);f.panel.resize(k);
      for(auto& v:f.panel)read(v);
    }
    if(!a)throw runtime_error("truncated studio track");
  }
  const Skin& operator[](int j)const{return frames[clamp(j,0,n-1)];}
};
struct Tribe{
  int count;
  float beat;
  V core,velocity;
  float width,slope,density;
  float lo,hi;
};
struct Ribbon{
  V home,aim,up,side;
  float ph,delay,foot,size,x,y;
};
static vector<Tribe> groups={
  // population, time at mark, position and velocity at the mark,
  // half length, thickness, breadth, minimum and maximum fish length.
  {71,63.038f,{44.286f,10.719f,2.794f},{-1.286f,.581f,-.026f},2.267f,.39f,.497f,.131f,.247f},
  {292,62.47f,{46.498f,8.157f,1.21f},{-1.687f,.361f,.213f},5.648f,.716f,1.341f,.154f,.264f},
  {521,64.23f,{49.317f,14.357f,-4.485f},{1.39f,1.39f,-.479f},7.378f,.75f,1.596f,.135f,.289f},
  {136,65.917f,{56.159f,14.526f,.359f},{-1.709f,1.663f,-.632f},3.191f,.537f,.873f,.124f,.237f},
  {396,66.564f,{59.434f,16.984f,-3.922f},{1.59f,1.188f,.267f},6.884f,.889f,1.192f,.196f,.384f},
  {44,66.276f,{52.973f,12.384f,2.046f},{1.642f,1.599f,-.181f},1.667f,.337f,.584f,.103f,.178f},
};
inline float pulse(float a){return expf(-sq(a));}
void closest(const Skin& s,V p,Feature& f){
  int index=0;
  for(const auto& h:s.panel){
    V d=p-h.a,e=h.b-h.a;
    if(d.len2()>sq(f.gap+h.r+2.16f)){index++;continue;}
    const float k=sat(d.dot(e)/(1e-10f+e.len2()));
    V v=d-e*k;
    if(v.len2()<sq(h.r+f.gap)){
      float gap=v.length()-h.r;
      if(gap<f.gap)f={h.a+e*k,v,gap,index};
    }
    index++;
  }
}
const V o={48,12,0};
struct School{
  Jelly& jelly;
  vector<Ribbon> streams;
  vector<Fish> fish;
  vector<Bio> bio;
  float lift=1,eyeGuard=1,avoidance=1;
  V aim(int i,float t)const{
    const auto& f=fish[i];const auto& a=streams[i];
    const auto& g=groups[f.group];
    float time=t-g.beat;
    float slant=.812f*time+.641f*a.delay+f.reflex;
    float s=a.delay+time*f.cruise;
    float wave=.322f*sinf(s*1.14f+time*.9f)+.131f*sinf(2.419f*s+.41f*t);
    float w=.36f*sinf(slant-.42f*s+.831f*f.group)+.123f*sinf(s*1.47f+1.676f*a.y);
    float x=a.x+.034f*sinf(a.ph+4.26f*t);
    float y=a.y+.023f*sinf(a.ph*1.81f-3.134f*t);
    float radius=1+.226f*cosf(s*.841f-.613f*time);
    float bank=.66f*sinf(.587f*s+.61f*time+g.beat*.64f)+.112f*a.delay;
    float du=(x*cosf(bank)-y*sinf(bank))*radius+wave*g.slope;
    float dv=(x*sinf(bank)+y*cosf(bank))*radius+w*g.density;
    V p=a.home+a.aim*(s+.041f*sinf(a.ph+2.61f*t))+a.up*du+a.side*dv;
    switch(f.group){
      case 0:
        p.y+=.214f*(cosf(s*1.414f-.41f*time)+.31f*a.y);
        p.z+=.361f*sinf(s*.742f-1.31f*time);
        break;
      case 1:p.y+=.326f*sinf(.683f*s+.61f*time);p.z+=.391f*cosf(.927f*s);break;
      case 2:p.y+=.834f*sinf(s*.613f);p.z+=.367f*sinf(.691f*s+1.41f);break;
      case 3:p.y+=.371f*sinf(s*.89f);p.z+=.271f*cosf(s*.616f);break;
      case 4:p.y+=.919f*cosf(.487f*s);p.z+=.771f*cosf(s*.661f+.331f*t);break;
      case 5:p.x+=.181f*cosf(s*.894f);break;
    }
    return p;
  }
  void hatch(float density){
    int school=0;
    for(const auto& g:groups){
      V aim=g.velocity.normal(),side=aim.cross(Y).normal(),up=side.cross(aim).normal();
      for(int j=0;j<int(g.count*density);j++){
        Fish f{};
        f.group=school;
        f.phase=randf(0,TAU);f.turn=randf(.781f,1.12f);
        f.cruise=g.velocity.length()*randf(.94f,1.06f);
        f.reflex=randf(-.077f,.122f);
        float d=randf(-1.f,1.f);
        float r=sqrtf(randf())*(.467f+.53f*sqrtf(1.f-d*d));
        float a=randf(0,TAU);
        f.length=randf(g.lo,g.hi);
        f.side=randf(-1,1);
        f.species=randf();
        f.scale=randf(.74f,1.265f);
        float ahead=d*g.width;
        float x=r*g.slope*cosf(a),y=r*g.density*sinf(a);
        fish.push_back(f);
        streams.push_back({g.core,aim,up,side,f.phase,ahead,0,0,x,y});
        bio.push_back({f.length,f.phase,f.species,f.side,f.scale,float(school)});
      }
      school++;
    }
    for(int i=0;i<(int)fish.size();i++){
      auto& f=fish[i];
      f.p=aim(i,60.f)+scatter()*.037f;
      f.v=(aim(i,60.05f)-f.p)/.05f;
      f.n=f.v.normal();f.speed=f.v.length();
      f.previous=f.p;
    }
  }
  void steer(int i,const Hash& grid,int frame){
    Fish& f=fish[i];float t=60+frame*dt;
    V desired=aim(i,t+.043f),guide=(desired-aim(i,t-.06f))*(1.f/.103f);
    V follow=guide+(desired-f.p).limited(.61f)*2.89f;
    V match{},scatter{};float sum=0;
    grid.find(f.p,[&](int j){
      if(j==i)return;
      const auto& q=fish[j];
      V d=f.p-q.p;
      float len=d.len2();
      if(len>sq(Hash::h))return;
      float bond=sq(1-len/sq(Hash::h))*(.67f-.33f*f.n.dot(d.normal()));
      if(f.group==q.group){match+=q.v*bond;sum+=bond;}
      if(len>sq(.685f*(f.length+q.length)))return;
      const V v=f.v-q.v;
      float z=clamp(-d.dot(v)/(.17f+v.len2()),0.f,.091f);
      V a=capsule(f.n,q.n,d+v*z,f.length*.369f,q.length*.369f);
      float h=.183f*(f.length+q.length)+.016f;
      float weight=ease(h,.419f*h,a.length());
      scatter+=a.normal()*(weight*(16.7f+12.f*sq(weight)));
    });
    if(sum>.0001f)follow=lerp(follow,match/sum,.386f*sat(sum));
    V acc=(follow-f.v)*7.18f+scatter;
    const float expectation=.211f+.16f*f.reflex;
    const int horizon=frame+int(expectation*96+.5f);
    const auto& now=jelly[frame];
    const auto& ahead=jelly[horizon];
    V near=f.p+f.v*expectation;
    Feature force{{},{},1.266f,-1};
    closest(ahead,near,force);
    if(force.id>=0){
      const int id=force.id;
      const bool fin=id>=88&&id<117;
      V n=force.offset.normal();
      const auto& a=ahead.panel[id];const auto& b=now.panel[id];
      V dh=((a.a-b.a)+(a.b-b.b))*(.5f/expectation);
      const float fall=ease(.76f*avoidance+f.length*.45f,-.061f,force.gap);
      const float push=clamp((dh-f.v).dot(n),0.f,3.f);
      V response=(n*(6.72f+push*4.33f)+dh*.576f)*fall;
      if(fin){
        V across=dh.cross(n);
        response+=across.cross(dh).normal()*(.63f*fall);
        response.y+=(lift*1.69f+.736f*dh.y)*fall;
      }
      acc+=response*(.933f+.168f*f.turn);
    }
    // Keep the orbit in an opening, from the point where it enters the gate.
    const Lens& lens=ahead.lens;
    V dist=near-lens.eye;
    acc+=dist.normal()*(29.76f*ease(1.337f,.331f,dist.length()));
    V focus=lens.orbit-lens.eye;
    float u=dist.dot(focus)/focus.len2();
    if(u>.012f&&u<1.03f&&t>62.436f){
      V off=dist-focus*u;
      float v=eyeGuard*ease(62.436f,63.01f,t);
      acc+=off.normal()*(v*21.17f*ease(.529f*u+.329f,.146f*u,off.length()));
    }
    const V direct=f.n;
    V next=(f.v+acc.limited(21.66f)*dt).limited(4.521f);
    const float speed=next.length();
    const float along=f.n.dot(next);
    if(along<.527f)acc+=f.n*((.527f-along)*16.3f);
    f.force=acc.limited(23.44f);
  }
  void move(Fish& f){
    f.previous=f.p;
    f.v=(f.v+f.force*dt).limited(4.521f);
    const float l=f.v.length();
    if(l>.096f){
      V v=f.v/l;
      const float angle=acosf(clamp(v.dot(f.n),-1.f,1.f));
      V b=(v-f.n*v.dot(f.n)).normal();
      const float tr=min(angle*.387f,12.173f*dt);
      if(tr>.00001f)f.n=(f.n*cosf(tr)+b*sinf(tr)).normal();
    }
    f.speed=lerp(f.speed,l,.147f);
    f.p+=f.v*dt;
  }
  void project(int i,const Hash& grid,const Skin& s){
    Fish& f=fish[i];V push{};
    grid.find(f.p,[&](int j){
      if(i==j)return;
      const auto& q=fish[j];
      V d=f.p-q.p;
      if(d.len2()>sq(.534f*(q.length+f.length)))return;
      V c=capsule(f.n,q.n,d,f.length*.385f,q.length*.385f);
      float l=c.length();
      float target=.117f*(f.length+q.length);
      if(l<target)push+=c*(.526f*(target/(l+1.e-8f)-1));
    });
    auto repel=[&](V off,float r){
      float v=off.length();
      if(v<r)push+=off*(r/(v+1e-7f)-1);
    };
    const V relative=f.p-s.lens.eye;
    repel(relative,.521f+f.length*.491f);
    Feature h{{},{},.242f,-1};
    closest(s,f.p,h);
    if(h.id>=0)repel(h.offset,s.panel[h.id].r+.031f+.54f*f.length);
    f.force=push.limited(.107f);
  }
  void run(const string& path){
    const int n=int(fish.size());Hash grid(n);
    ofstream out(path+".track",ios::binary);
    const int frames=181,rate=24;const float first=60.75f;
    put(out,n);put(out,frames);put(out,first);put(out,rate);
    for(const auto& x:bio)put(out,x);
    const auto start=Clock::now();
    for(int frame=0;frame<792;frame++){
      grid.fill(fish);
      #pragma omp parallel for schedule(static)
      for(int i=0;i<n;i++)steer(i,grid,frame);
      for(auto& f:fish)move(f);
      grid.fill(fish);
      for(int j=0;j<(frame<6?6:2);j++){
        #pragma omp parallel for schedule(static)
        for(int i=0;i<n;i++)project(i,grid,jelly[frame+1]);
        for(auto& f:fish){f.p+=f.force;f.v+=(f.force*(.238f/dt));}
      }
      if(frame>=71 && (frame+1)%4==0){
        for(auto& f:fish)put(out,Sample{f.p-o,f.n,f.speed});
      }
    }
    printf("%s %d agents %d frames %.2f s\n",path.c_str(),n,frames,chrono::duration<double>(Clock::now()-start).count());
  }
};
int main(int argc,char** argv){
  if(argc<3)return 1;
  omp_set_num_threads(3);
  Jelly jelly(argv[1]);
  School school{jelly};
  if(argc>3)school.eyeGuard=atof(argv[3]);
  if(argc>4)school.avoidance=atof(argv[4]);
  if(argc>5)school.lift=atof(argv[5]);
  school.hatch(argc>6?atof(argv[6]):1.f);
  school.run(argv[2]);
}
