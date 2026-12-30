// Position projection against an anisotropic envelope for the rigid body
// and the two wing arcs. Spread the correction in *time* as well as space
// to anticipate close passes without discontinuities in flight direction.
#include <cmath>
#include <cstdlib>
#include <cstdio>
#include <iostream>
#include <fstream>
#include <vector>
#include <algorithm>
#include <numeric>
#include <chrono>
#include <omp.h>

using namespace std;
using Clock=chrono::steady_clock;
#include "wingframe.hpp"
struct Card{float born,size,phase,freq,span,warmth,tint,beta,x,z,free,lift;};
struct Arc{V fwd;float size,weight,tilt;};
struct Stats{
  int n=0,bad=0,touch=0;
  double mean=0;
  float worst=1,closest=20;
  int a=0,b=0;
  void put(int i,int j,float d,float r,float k){
    n++;
    if(r<.985f){mean+=sq(1-r);touch++;}
    if(r<.78f)bad++;
    if(r<worst){a=i;b=j;worst=r;}
    closest=min(closest,d/k);
  }
};
int main(int argc,char**argv){
  if(argc<3){cerr<<"separate in.f32 out.f32 [iterations] [threads]\n";return 1;}
  const int its=argc>3?atoi(argv[3]):84;
  omp_set_num_threads(argc>4?atoi(argv[4]):4);
  ifstream in(argv[1],ios::in|ios::binary);
  float h[8];in.read((char*)h,sizeof(h));
  if(!in.good()||h[0]<1||h[0]>3200||h[1]<1||h[1]>2048||h[4]!=12){cerr<<"Invalid path data\n";return 2;}
  const int n=h[0],m=h[1],len=n*m;
  const float margin=argc>5?atof(argv[5]):.0f;
  vector<float> rule(n*n,margin);
  if(argc>6){
    ifstream marks(argv[6],ios::in|ios::binary);
    marks.read((char*)rule.data(),rule.size()*sizeof(float));
    if(!marks.good()){cerr<<"Pair constraints missing\n";return 3;}
  }
  const float dt=1.f/h[2],start=h[3];
  vector<Card> birds(n);
  vector<V> target(len),p(len),offset(len),cor(len),delta(len);
  vector<Arc> a(len);
  vector<Stats> stats(m);
  in.read((char*)birds.data(),n*sizeof(Card));in.read((char*)target.data(),len*sizeof(V));
  if(!in.good()){cerr<<"Missing knots\n";return 2;}
  p=target;
  const auto then=Clock::now();
  auto begin=[&](int j){return max(0,j)*n;};
  auto end=[&](int j){return min(m-1,j)*n;};
  for(int j=0;j<m;j++)for(int i=0;i<n;i++){
    const auto &b=birds[i];int l=j*n+i;
    float t=j*dt+start-b.born;
    float fold=sm((t+.029f)/.08f)*sm((.617f-t)/.523f);
    float growth=1.f+.042f*fold+.149f*sm((j*dt+start-3.64f)/.601f);
    float size=b.size*sm(t/b.span)*growth;
    float stiffness=.119f+.886f*sm(t/.32f);
    float tilt=clamp(abs(b.beta)*.32f+.16f*abs(sinf(b.phase+1.51f*t)),.0f,.61f);
    a[l]={{1,0,0},size,stiffness*(i==0?.023f:1.f/(.53f+1.97f*b.size*b.size)),tilt};
  }
  // Smooth unopposed turns in the initially penned trajectories. Anchors
  // and launch velocities are protected through the first wing opening.
  for(int pass=0;pass<9;pass++){
    for(int j=1;j<m-1;j++)for(int i=0;i<n;i++){
      const int k=j*n+i;
      const float s=j*dt+start-birds[i].born;
      const float blend=.442f*sm(s/.18f);
      cor[k]=(p[k+n]+p[k-n]-p[k]*2.f)*blend;
    }
    for(int k=n;k<len-n;k++)p[k]+=cor[k];
  }
  target=p;
  for(int it=0;it<=its;it++){
    const bool report=!it||it==its||it%24==0;
    const float phase=sm(float(it)/max(1,its-1));
    const float press=.46f+.121f*phase;
    const float bind=.009f*(1-phase)+.0006f;
    // Corrections are convolved with successively tighter kernels.
    const float span=2.91f-1.79f*phase;
    int rad=int(ceilf(2.69f*span));
    float kernel[48]={};
    float sum=0;
    for(int i=-rad;i<=rad;i++){float b=expf(-.5f*sq(i/span));kernel[i+rad]=b;sum+=b;}
    for(int i=0;i<=2*rad;i++)kernel[i]/=sum;
    fill(cor.begin(),cor.end(),V{});
    #pragma omp parallel for schedule(dynamic,5)
    for(int j=0;j<m;j++){
      int k=j*n;
      auto &st=stats[j];st=Stats{};
      vector<int> ids;
      ids.reserve(n);
      for(int i=0;i<n;i++){
        auto &ai=a[k+i];
        if(ai.size<.041f)continue;
        V v=p[end(j+4)+i]-p[begin(j-4)+i];
        ai.fwd=v.norm2()>1e-8f?v.unit():V{1,0,0};
        ids.push_back(k+i);
      }
      sort(ids.begin(),ids.end(),[&](int i,int j){return p[i].x<p[j].x;});
      float biggest=0;
      for(size_t ii=0;ii<ids.size();ii++){
        int i=ids[ii]; auto &ai=a[i];V pos=p[i];
        float reach=(ai.size+biggest)*.824f;
        biggest=max(biggest,ai.size);
        for(int jj=(int)ii-1;jj>=0;jj--){
          const int q=ids[jj];auto &aq=a[q];
          V d=pos-p[q];
          if(d.x>reach)break;
          const float crowd=ai.size+aq.size;
          float d2=d.norm2();
          if(d2>sq(.824f*crowd)||d2<1e-14f)continue;
          V x=(ai.fwd+aq.fwd).unit();
          V z=x.cross(abs(x.y)>.993f?V{0,0,1}:up).unit(),y=z.cross(x);
          const float diverge=sqrtf(max(0.f,.5f-.5f*ai.fwd.dot(aq.fwd)));
          const float bank=.5f*(ai.tilt+aq.tilt);
          const float t=rule[(i-k)*n+(q-k)];
          const float sx=mixf(.278f+.232f*diverge,.814f,t);
          const float sy=mixf(.269f+.188f*bank+.079f*diverge,.814f,t);
          const float sz=mixf(.668f-.116f*bank,.814f,t);
          float r2=sq(d.dot(x)/sx)+sq(d.dot(y)/sy)+sq(d.dot(z)/sz);
          if(r2>=crowd*crowd)continue;
          float r=sqrtf(r2)/crowd;
          if(report)st.put(i-k,q-k,sqrtf(d2),r,crowd);
          const float alpha=press/(ai.weight+aq.weight);
          const float ratio=min(16.f,1.f/r-1.f);
          const V push=d*(alpha*ratio);
          cor[i]+=push*ai.weight;cor[q]+=push*(-aq.weight);
        }
      }
    }
    if(report){
      int bad=0,touch=0,lowest=0;double mean=0;
      float closest=100;
      for(int j=0;j<m;j++){
        bad+=stats[j].bad;touch+=stats[j].touch;mean+=stats[j].mean;
        closest=min(closest,stats[j].closest);
        if(stats[j].worst<stats[lowest].worst)lowest=j;
      }
      const auto& w=stats[lowest];
      cerr<<"pass "<<it<<" near "<<touch<<" deep "<<bad<<" rms "<<sqrt(mean/max(1,touch))
        <<" min "<<w.worst<<" at "<<h[5]+start+lowest*dt<<" pair "<<w.a<<"/"<<w.b
        <<" bodies "<<closest<<" wall "<<chrono::duration<double>(Clock::now()-then).count()<<"\n";
    }
    if(it==its)break;
    #pragma omp parallel for schedule(static)
    for(int j=0;j<m;j++){
      int k=j*n;
      for(int i=0;i<n;i++){
        int l=k+i;
        float age=j*dt+start-birds[i].born;
        float gate=sm(age/.101f);
        V corr={};
        for(int z=-rad;z<=rad;z++)corr+=cor[clamp(j+z,0,m-1)*n+i]*kernel[z+rad];
        V bias=(offset[begin(j-1)+i]+offset[end(j+1)+i])*.5f-offset[l];
        V bend=(offset[begin(j-2)+i]+offset[end(j+2)+i])*.5f-offset[l];
        V smooth=bias*(.536f-.121f*phase)-bend*.077f;
        delta[l]=(corr+smooth-offset[l]*bind)*gate;
      }
    }
    for(int k=0;k<len;k++){
      offset[k]+=delta[k];
      p[k]=target[k]+offset[k];
    }
  }
  ofstream out(argv[2],ios::out|ios::binary);
  out.write((const char*)h,sizeof(h));out.write((const char*)birds.data(),n*sizeof(Card));
  out.write((const char*)p.data(),len*sizeof(V));
  return !out.good();
}
