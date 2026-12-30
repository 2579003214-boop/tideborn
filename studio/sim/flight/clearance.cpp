#include "wingframe.hpp"
#include <iostream>
#include <fstream>
#include <vector>
#include <tuple>

struct Result{
  size_t visits=0,candidates=0,close=0,core=0,deep=0,big=0;
  float minimum=1.f,peak=0;
  int first=-1,second=-1,j=0;
};
int main(int argc,char**argv){
  if(argc<3)return 1;
  ifstream in(argv[1],ios::in|ios::binary);
  ofstream csv(argv[2]);
  float h[8];in.read((char*)h,sizeof(h));
  if(!in.good()||h[4]!=16)return 2;
  const int n=h[0],m=h[1];
  vector<Action> a(n);
  vector<Form> forms(n);
  Result stat;
  csv<<"frame,a,b,partA,partB,ratio,gap,importance,time\n";
  for(int j=0;j<m;j++){
    in.read((char*)a.data(),sizeof(Action)*n);
    if(!in.good())return 3;
    vector<int> active;
    for(int i=0;i<n;i++)if(a[i].size>.023f){
      forms[i].init(a[i]);active.push_back(i);
    }
    sort(active.begin(),active.end(),[&](int i,int k){return forms[i].lo.x<forms[k].lo.x;});
    for(int ii=0;ii<(int)active.size();ii++){
      int i=active[ii];
      const Form& f=forms[i];
      for(int kk=ii+1;kk<(int)active.size();kk++){
        int k=active[kk];
        const Form& g=forms[k];
        if(g.lo.x>f.hi.x)break;
        stat.visits++;
        if(!f.meets(g))continue;
        stat.candidates++;
        float ratio=1,gap=0;
        int ix=-1,iy=-1;
        for(int x=0;x<f.n;x++)for(int y=0;y<g.n;y++){
          const auto& p=f.limbs[x];const auto& q=g.limbs[y];
          const float r=p.r+q.r;
          const float d=lineGap(p,q);
          if(d<sq(r*ratio)){
            ratio=sqrtf(d)/r;ix=x;iy=y;gap=r-sqrtf(d);
          }
        }
        if(ratio>=1.f)continue;
        const auto &w=a[i],&v=a[k];
        const bool visible=(abs(w.u-.5f)<.56f&&abs(w.v-.5f)<.64f&&w.depth>.05f);
        const float weight=visible?max(0.f,720.f*gap/max(w.height,v.height)):0;
        csv<<j<<","<<i<<","<<k<<","<<ix<<","<<iy<<","<<ratio<<","<<gap<<","<<weight<<","<<h[3]+j/h[2]<<"\n";
        stat.close++;
        if(ix<2||iy<2)stat.core++;
        if(ratio<.39f)stat.deep++;
        if(weight>1.f)stat.big++;
        if(ratio<stat.minimum)stat.minimum=ratio;
        if(weight>stat.peak){stat.peak=weight;stat.first=i;stat.second=k;stat.j=j;}
      }
    }
  }
  cout<<"pairs "<<stat.visits<<" candidates "<<stat.candidates<<" near "<<stat.close<<" deep "<<stat.deep
    <<" involving head or body "<<stat.core<<" >1px "<<stat.big<<" peak "<<stat.peak<<" frame "<<stat.j
    <<" time "<<h[3]+stat.j/h[2]<<" pair "<<stat.first<<"/"<<stat.second<<"\n";
}
