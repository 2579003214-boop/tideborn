// Finite-core, convected filament model for bubbles shed at the tips of
// both flippers and both flukes. Two secondary sheets follow the flippers.
// External flow includes the translating and bending body, a slow current,
// buoyancy, and the mean component of the local downwash.
#include "../shoal/reef.hpp"
constexpr int R=48, B=7,FPS=24, K=181,NX=37;
constexpr float dt=1.f/R,t0=45.25f;
constexpr int stride=96/R;
struct Station{V edge,lead,n,side,aft;};
struct Body{V p;float radius;};
struct Sample{Station lip[B];Body body[NX];};
struct Node{V p;float gamma,edge,activity;V vector;};
struct Segment{V point,dl;float r2;};
struct Output{V p;float gamma,activity;};
struct Source {
  vector<Sample> frames;
  void load(const char* file){
    ifstream stream(file,ios::binary);float head[5];stream.read((char*)head,sizeof(head));
    if(head[1]!=96||head[2]!=t0||head[3]!=B||head[4]!=NX)throw runtime_error("Mismatched hull");
    frames.resize((int)head[0]);stream.read((char*)frames.data(),frames.size()*sizeof(Sample));
    if(!stream)throw runtime_error("Incomplete skeleton data");
  }
  int size()const{return (int)frames.size();}
  const Sample& operator[](int step)const{return frames[clamp(step,0,size()-1)];}
};
Source scene;
static Node lines[B][K];
static V prevV[B][K],newV[B][K];
static vector<Segment> filaments;
float intensity=1,flow=1,drift=1;
Node emit(int now,int i){
  const Station& s=scene[now].lip[i];
  auto motion=(scene[now+3].lip[i].edge-scene[now-3].lip[i].edge)*16.;
  auto head=(scene[now+3].lip[i].lead-scene[now-3].lip[i].lead)*16.;
  float radial=motion.dot(s.side);
  float velocity=-motion.dot(s.aft);
  const float yaw=motion.dot(s.n);
  float incidence=lerp(yaw,head.dot(s.n),.35f);
  const float sign=i%2==0?-1.f:1.f;
  float strength=i<2?.73f:i<4?.938f:i<6?.294f:.117f;
  // Smooth stall limit. A change of vertical velocity reverses the line.
  float gamma=sign*strength*(.33f+.11f*velocity-2.317f*tanhf(incidence*.363f));
  if(i==6)gamma=.197f*tanhf((motion.z+.37f)*.73f);
  const float energy=sat(.176f+.42f*abs(gamma)+.067f*abs(incidence)+.042f*velocity);
  const float time=now/96.f;
  float wave=.096f*sinf(6.72f*time+i*2.121f)+.044f*sinf(10.28f*time-i);
  V v=s.aft*(.218f+.069f*max(0.f,velocity))+s.n*(incidence*.408f+wave)
    +s.side*(radial*.168f+.094f);
  return {s.edge,gamma*(1.f+wave),time,energy,v};
}
void segments(int n){
  filaments.clear();
  for(int i=0;i<B;i++){
    for(int j=0;j<n-1;){
      const int hop=j>71?4:j>18?3:1;
      const int end=min(n-1,j+hop);
      const Node& l=lines[i][j];const Node& r=lines[i][end];
      float age=dt*(j+end)*.5f;
      V d=r.p-l.p;
      float gamma=(l.gamma+r.gamma)*.5f;
      const float weight=gamma*expf(-age*.641f);
      float core=.109f+sqrtf(age)*.147f;
      float thick=sq(core)+.047f*d.len2();
      filaments.push_back({lerp(l.p,r.p,.5f),d*(weight*intensity/(4*PI)),thick});
      j=end;
    }
  }
}
V stream(V p){
  V v{};
  for(const Segment& s:filaments){
    const V d=p-s.point;
    const float q=d.len2();
    if(q>41.f)continue;
    const float r2=q+s.r2;
    const float fall=1.f-q/41.f;
    v+=s.dl.cross(d)*(fall*fall/(sqrtf(r2)*r2));
  }
  return v;
}
V obstacle(int now,V p){
  const auto& shape=scene[now];
  V v{};
  for(int i=1;i<NX;i+=3){
    const Body& b=shape.body[i];
    V d=p-b.p;
    float r2=d.len2();
    if(r2>sq(3.42f*b.radius+.264f))continue;
    const V u=(scene[now+2].body[i].p-scene[now-2].body[i].p)*24.f;
    const float R=1.17f*b.radius;
    float scale=min(1.f,R*R/(r2+1e-5f));
    const float f=scale*sqrtf(scale);
    const V radial=d.normal();
    v+=(radial*(u.dot(radial)*3.)-u)*(.149f*f);
    if(r2<sq(b.radius+.121f))v+=radial*((b.radius+.121f-sqrtf(r2))*9.64f);
  }
  return v.limited(2.378f);
}
V advection(int now,int strand,int j,const Node& node){
  const V p=node.p;
  float age=j*dt;
  float time=now/96.f;
  const float a=p.x*.677f+.917f*p.z-.476f*time;
  const float b=.623f*p.y-.337f*p.x+.396f*time;
  V tide{.096f*cosf(a)+.059f*sinf(b),.066f*cosf(.42f*p.z-time*.343f),-.107f*sinf(a*.743f)+.073f*cosf(b)};
  tide*=drift;
  tide.y+=.137f+.066f*node.activity;
  V wash=node.vector*expf(-age*3.486f)*flow;
  V induction=stream(p).limited(2.061f);
  V displacement=obstacle(now,p);
  return tide+induction+wash+displacement;
}
void simulate(const string& output){
  ofstream out(output,ios::binary);
  const int total=scene.size();
  int first=int(roundf((49.-t0)*96));
  const int frames=(total-1-first)/(96/FPS)+1;
  int head[]={frames,B,K,R,FPS};
  out.write((const char*)head,sizeof(head));
  float begin=49.f;put(out,begin);
  auto start=chrono::steady_clock::now();
  int index=0;
  filaments.reserve(B*K);
  float peak=0,stepMax=0;
  for(int now=0;now<total;now+=stride){
    int active=min(K,now/stride+1);
    for(int i=0;i<B;i++){
      lines[i][0]=emit(now,i);prevV[i][0]=lines[i][0].vector;
    }
    if(now>=first&&(now-first)%(96/FPS)==0){
      if(active!=K)throw runtime_error("Short history");
      for(int i=0;i<B;i++)for(int j=0;j<K;j++){
        Node a=lines[i][j];put(out,Output{a.p,a.gamma,a.activity});
        if(j)stepMax=max(stepMax,(a.p-lines[i][j-1].p).length());
      }
      if(index%60==0)fprintf(stderr,"film %.3f   frame %d / %d    speed %.3f   longest edge %.3f    seconds %.3f\n",
        t0+now/96.f,index,frames,peak,stepMax,chrono::duration<double>(chrono::steady_clock::now()-start).count());
      index++;
    }
    segments(active);
    #pragma omp parallel for schedule(static)
    for(int k=0;k<B*active;k++){
      int i=k/active,j=k%active;
      newV[i][j]=advection(now,i,j,lines[i][j]);
    }
    for(int i=0;i<B;i++){
      for(int j=min(active,K-1)-1;j>=0;j--){
        Node n=lines[i][j];
        V v=newV[i][j];
        V u=j?v*1.5f-prevV[i][j]*.5f:v;
        peak=max(peak,u.length());
        n.p+=u.limited(4.791f)*dt;
        if(j>0&&j+1<active){
          // Core spreading regularises wavelengths below two material cells.
          V rest=lerp(lines[i][j-1].p,lines[i][j+1].p,.5f)-lines[i][j].p;
          n.p+=rest*(.113f+.081f*ease(0.f,2.f,dt*j));
        }
        lines[i][j+1]=n;prevV[i][j+1]=v;
      }
    }
  }
  if(index!=frames||!out)throw runtime_error("simulation incomplete");
}
int main(int argc,char** argv){
  if(argc<3)return 1;
  omp_set_num_threads(2);
  scene.load(argv[1]);
  if(argc>3)intensity=atof(argv[3]);
  if(argc>4)flow=atof(argv[4]);
  if(argc>5)drift=atof(argv[5]);
  simulate(argv[2]);
}
