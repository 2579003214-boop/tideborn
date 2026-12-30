#pragma once
#include <algorithm>
#include <array>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <fstream>
#include <string>
#include <stdexcept>
#include <vector>

// Constructive rock volumes. All the coordinates here are object-space
// survey units. No view, pixels or illumination are assumed.
namespace stone {
using std::sqrt;
using std::min;
using std::max;
using std::abs;
using std::floor;
using std::vector;
using std::array;
struct V {
  float x=0,y=0,z=0;
  float &operator[](int i){return i==0?x:i==1?y:z;}
  float operator[](int i)const{return i==0?x:i==1?y:z;}
};
V operator+(V a,V b){return {a.x+b.x,a.y+b.y,a.z+b.z};}
V operator-(V a,V b){return {a.x-b.x,a.y-b.y,a.z-b.z};}
V operator*(V a,float t){return {a.x*t,a.y*t,a.z*t};}
V operator*(V a,V b){return {a.x*b.x,a.y*b.y,a.z*b.z};}
V operator/(V a,float t){return a*(1.f/t);}
V cross(V a,V b){return {a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x};}
float dot(V a,V b){return a.x*b.x+a.y*b.y+a.z*b.z;}
float length(V p){return sqrt(dot(p,p));}
V unit(V p){return p/max(.000001f,length(p));}
float sat(float t){return min(1.f,max(.0f,t));}
float mix(float a,float b,float t){return a+t*(b-a);}
V mix(V a,V b,float t){return a+(b-a)*t;}
float cubic(float t){return t*t*(3.f-2.f*t);}
float gate(float a,float b,float t){return cubic(sat((t-a)/(b-a)));}
float smin(float a,float b,float k){
  float separation=max(.0f,k-abs(a-b));
  return min(a,b)-.25f*separation*separation/k;
}
float smax(float a,float b,float k){return -smin(-a,-b,k);}
uint32_t dice(uint32_t n){
  n^=n>>16;n*=0x7feb352dU;n^=n>>15;n*=0x846ca68bU;n^=n>>16;
  return n;
}
float value(unsigned u){return float(dice(u)>>8)*(1.f/8388608.f)-1.f;}
float noise(float x,float y,float z,unsigned seed=0){
  int i=floor(x),j=floor(y),k=floor(z);
  float u=cubic(x-i),v=cubic(y-j),w=cubic(z-k);
  constexpr unsigned a=0x21a59ec3U,b=0x48853fb5U,c=0x9e3779b9U;
  unsigned cell=i*a+j*b+k*c+seed;
  auto xy=[&](unsigned o){
    return mix(mix(value(o),value(o+a),u),mix(value(o+b),value(o+b+a),u),v);
  };
  return mix(xy(cell),xy(cell+c),w);
}
float noise(V v,unsigned k=0){return noise(v.x,v.y,v.z,k);}

struct Section {float y,x,z,rx,rz;};
struct Tower {
  vector<Section> band;
  float exponent=2.f;
  float operator()(V p)const{
    int i=1,n=band.size();
    while(i<n-1&&p.y>band[i].y)i++;
    const Section &a=band[i-1],&b=band[i];
    float t=sat((p.y-a.y)/(b.y-a.y));
    t=mix(t,cubic(t),.154f);
    float x=p.x-mix(a.x,b.x,t);
    float z=p.z-mix(a.z,b.z,t);
    float rx=mix(a.rx,b.rx,t),rz=mix(a.rz,b.rz,t);
    float absX=abs(x),absZ=abs(z);
    // Rounded polygonal sections keep freshly sheared faces relatively flat.
    float x0=absX/rx,z0=absZ/rz;
    float d=(sqrt(x0*x0+z0*z0)-1.f)*min(rx,rz);
    if(exponent>2.01f) {
      float d2=(max(max(x0,z0),.694f*x0+.755f*z0)-1.f)*min(rx,rz);
      d=mix(d,d2,sat((exponent-2.f)*.412f));
    }
    float height=max(band[0].y-p.y,p.y-band.back().y);
    return smax(d,height,min(.72f,min(rx,rz)*.38f));
  }
};
struct Cave {
  float x,y,w,h,slant,depth;
  float operator()(V p)const{
    float xx=p.x-x-p.y*slant-p.z*depth;
    float yy=p.y-y-.046f*p.z;
    float d=std::hypot(xx/w,max(.0f,yy)/h);
    return (d-1.f)*min(w,h);
  }
};
struct Rock {
  vector<Tower> bodies;
  vector<Cave> caverns;
  float wear=1.f, tilt=.22f,wash=1.f;
  unsigned salt=1;
  void add(std::initializer_list<Section> shape,float exponent=3.4f){bodies.push_back({shape,exponent});}
  float solid(V p)const{
    float d=bodies[0](p);
    for(int i=1;i<int(bodies.size());i++)d=smin(d,bodies[i](p),1.007f);
    for(const auto& c:caverns)d=smax(d,-c(p),1.417f);
    return d;
  }
  float operator()(V p)const{
    // Large fractures, inclined beds and notches from the surf are distinct
    // processes. A shared broken domain keeps the beds continuous around a corner.
    float coarse=solid(p);
    if(coarse>19.f || coarse<-17.f)return coarse;
    unsigned s=1837*salt;
    V q{p.x-tilt*p.y,p.y+.126f*p.z-.218f*p.x,p.z+.067f*p.y};
    float shear=noise(q*V{.063f,.024f,.081f},s);
    float fold=noise(q*V{.041f,.047f,.059f},s+1);
    float bedding=noise(q*V{.018f,.052f,.024f},s+2);
    float fissure=noise(q*V{.107f,.063f,.085f},s+3);
    float broken=noise(q*V{.081f,.047f,.105f},s+4);
    V warp=V{shear*2.383f+fissure*.823f,fold*2.141f+broken*.915f,bedding*2.964f+fissure*.624f};
    float y=q.y+bedding*2.031f+shear*.69f;
    float ledge=noise(q.x*.061f,y*.219f,q.z*.049f,s+5);
    float joint=std::floor(y/5.4f)+.5f;
    float offset=y-5.4f*joint;
    float crack=gate(1.127f,.138f,abs(offset));
    float pad=gate(-2.4f,.48f,offset)*gate(2.71f,1.58f,offset);
    float sea=gate(6.3f,.7f,abs(p.y-.314f+broken*.844f));
    float pinnacle=gate(79.f,104.f,p.y);
    float stratum=(1.79f*ledge+crack*.482f-pad*.73f)*(1.f-.58f*pinnacle);
    warp.y+=min(1.f,wear)*(.48f*ledge-.453f*crack);
    float d=solid(p+warp*(wear*(1.f-.407f*pinnacle)));
    if(abs(d)>9.8f)return d;
    V r=q+warp*.34f;
    float flutes=noise(r*V{.28f,.048f,.314f},s+6);
    float stria=noise(r*V{.472f,.107f,.391f},s+7);
    float cleft=gate(.32f,.047f,abs(flutes+.226f*stria));
    float scarp=abs(noise(r*V{.142f,.074f,.184f},s+8))-.451f;
    float grain=noise(r*V{.614f,.377f,.581f},s+9);
    float ruin=noise(r*V{.179f,.294f,.158f},s+10);
    float flaked=stratum*.493f+1.12f*flutes+.578f*stria+1.38f*scarp+.533f*cleft+.559f*grain+.84f*ruin;
    d+=flaked*wear*(1.f-.521f*pinnacle);
    d+=wash*sea*(1.144f+.973f*broken+.516f*flutes);
    return d;
  }
};
struct Triangle {uint32_t a,b,c;};
struct Vertex {
  V p,n;
  float exposure=0, openness=0;
};
struct Volume {
  int nx,ny,nz;
  float h;
  V low,high;
  vector<float> field;
  vector<Vertex> vertices;
  vector<Triangle> indices;
  Volume(V lo,V hi,float dx):h(dx),low(lo),high(hi){
    nx=std::ceil((hi.x-lo.x)/dx)+1;
    ny=std::ceil((hi.y-lo.y)/dx)+1;nz=std::ceil((hi.z-lo.z)/dx)+1;
    field.resize(size_t(nx)*ny*nz);
  }
  int at(int i,int j,int k)const{return (k*ny+j)*nx+i;}
  V position(int i,int j,int k)const{return low+V{float(i),float(j),float(k)}*h;}
  template<typename Field> void survey(const Field &distance){
    #pragma omp parallel for schedule(dynamic,3)
    for(int k=0;k<nz;k++)for(int j=0;j<ny;j++)for(int i=0;i<nx;i++){
      float d=distance(position(i,j,k));
      if(i==0||j==0||k==0||i==nx-1||j==ny-1||k==nz-1)d=max(d,h*.62f);
      field[at(i,j,k)]=d;
    }
  }
  float sample(V q) const{
    q=(q-low)/h;
    int i=floor(q.x),j=floor(q.y),k=floor(q.z);
    if(i<0||i+1>=nx||j<0||j+1>=ny||k<0||k+1>=nz)return 96.f;
    float u=q.x-i,v=q.y-j,w=q.z-k;
    auto slice=[&](int p){
      return mix(mix(field[p],field[p+1],u),mix(field[p+nx],field[p+nx+1],u),v);
    };
    int a=at(i,j,k);
    return mix(slice(a),slice(a+nx*ny),w);
  }
  V grad(V p)const{
    float r=h*.764f;
    V dx{r,0,0},dy{0,r,0},dz{0,0,r};
    return unit(V{sample(p+dx)-sample(p-dx),sample(p+dy)-sample(p-dy),sample(p+dz)-sample(p-dz)});
  }
  void faces(){
    const int pitch[3]={1,nx,nx*ny};
    vector<int> map(field.size(),-1);
    const int base[8]={0,1,nx,nx+1,nx*ny,nx*ny+1,nx*ny+nx,nx*ny+nx+1};
    for(int k=0;k<nz-1;k++)for(int j=0;j<ny-1;j++)for(int i=0;i<nx-1;i++){
      const int p=at(i,j,k);
      int bits=0;
      float phi[8];
      for(int v=0;v<8;v++){
        phi[v]=field[p+base[v]];
        if(phi[v]<0.f)bits|=1<<v;
      }
      if(bits==0||bits==255)continue;
      const uint32_t index=uint32_t(vertices.size());
      map[p]=index;
      V corner{};
      int edgeCount=0;
      for(int b=0;b<3;b++)for(int v=0;v<8;v++){
        if((v>>b)&1)continue;
        const int end=v|(1<<b);
        if(((bits>>v)^(bits>>end))&1){
          float t=phi[v]/(phi[v]-phi[end]);
          V a{float(v&1),float((v>>1)&1),float((v>>2)&1)};
          a[b]=std::clamp(t,.024f,.976f);
          corner=corner+a;
          edgeCount++;
        }
      }
      V pos=position(i,j,k)+corner*(h/edgeCount);
      vertices.push_back({pos,grad(pos)});
      for(int a=0;a<3;a++){
        if(!((bits^(bits>>(1<<a)))&1))continue;
        int ri=(a+1)%3,si=(a+2)%3;
        int r=pitch[ri],s=pitch[si];
        if(!(bits&1))std::swap(r,s);
        if(p-r-s<0||map[p-r]<0||map[p-s]<0||map[p-r-s]<0)
          throw std::runtime_error("Volume boundary opened");
        uint32_t b=map[p-r],c=map[p-r-s],d=map[p-s];
        V ac=vertices[index].p-vertices[c].p,bd=vertices[b].p-vertices[d].p;
        if(dot(ac,ac)<dot(bd,bd)){
          indices.push_back({index,b,c});indices.push_back({index,c,d});
        }else{
          indices.push_back({index,b,d});indices.push_back({b,c,d});
        }
      }
    }
  }
  void occlusion(){
    #pragma omp parallel for schedule(static)
    for(int i=0;i<int(vertices.size());i++){
      auto &v=vertices[i];
      V p=v.p,n=v.n;
      float cover=0,amount=0,weight=0;
      V axis=abs(n.y)>.942f?V{0,0,1}:V{0,1,0};
      V a=unit(cross(n,axis)),b=unit(cross(n,a));
      // Free space in the hemisphere, and fine concavity in the first few cells.
      constexpr int rays=19;
      for(int j=0;j<rays;j++){
        float up=(j+.418f)/rays;
        float phi=j*2.3999632f;
        V side=a*std::cos(phi)+b*std::sin(phi);
        V dir=n*up+side*sqrt(1.f-up*up);
        float shadow=0;
        float dist=h;
        for(int sampleIndex=0;sampleIndex<7;sampleIndex++){
          float p0=sample(p+n*(.268f*h)+dir*dist);
          float failure=sat(.53f-p0/(dist*.667f));
          float ambient=1.f-.065f*sampleIndex;
          shadow=max(shadow,ambient*failure);
          if(sampleIndex<=2)cover+=gate(.773f,-.13f,p0/dist)*(.083f+.917f*up);
          dist*=1.847f;
        }
        float w=.317f+up+.47f*max(0.f,dir.y);
        amount+=w*shadow;weight+=w;
      }
      v.exposure=sat(1.176f-amount/weight*1.51f);
      v.openness=sat(1.19f-1.836f*cover/(rays*1.65f));
    }
  }
  void store(const std::string &path) const{
    std::ofstream file(path,std::ios::binary);
    if(!file)throw std::runtime_error("Cannot write rock");
    const uint32_t dims[2]={uint32_t(vertices.size()),uint32_t(indices.size())};
    static_assert(sizeof(Vertex)==8*sizeof(float));
    file.write((const char*)dims,sizeof(dims));
    file.write((const char*)vertices.data(),vertices.size()*sizeof(Vertex));
    file.write((const char*)indices.data(),indices.size()*sizeof(Triangle));
    std::printf("%s  %.3f units/cell  %zu vertices  %zu triangles\n",path.c_str(),h,vertices.size(),indices.size());
    std::fflush(stdout);
  }
};
}
