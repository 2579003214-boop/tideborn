// Build periodic scalar fields used as inputs to light transport and to
// displacements on stone, foam and high cloud. The data are scene-independent.
#include "lattice.hpp"
using namespace sky;
int corrected(int v,int n){return (v+n)%n;}
float cells(float x,float y,float z,int n,int seed,float *channels=nullptr) {
  x=fract(x)*n;y=fract(y)*n;z=fract(z)*n;
  int i=int(x),j=int(y),k=int(z);
  float a=10.f,b=10.f;
  for(int u=i-1;u<=i+1;u++)for(int v=j-1;v<=j+1;v++)for(int w=k-1;w<=k+1;w++){
    int l=corrected(u,n),m=corrected(v,n),p=corrected(w,n);
    float dx=(u+.08f+.84f*rand3(l,m,p,seed+1))-x;
    float dy=(v+.08f+.84f*rand3(l,m,p,seed+2))-y;
    float dz=(w+.08f+.84f*rand3(l,m,p,seed+3))-z;
    float r=dx*dx+dy*dy+dz*dz;
    if(r<a){b=a;a=r;}else b=min(b,r);
  }
  a=std::sqrt(a);b=std::sqrt(b);
  if(channels) {
    channels[0]=a;
    channels[1]=b;
  }
  return 1.f-unit(a);
}
float gradNoise(float x,float y,float z,int n,int seed) {
  x=fract(x)*n;y=fract(y)*n;z=fract(z)*n;
  int i=int(x),j=int(y),k=int(z);
  float u=fade(x-i),v=fade(y-j),w=fade(z-k);
  auto corner=[&](int l,int m,int p){
    int ix=corrected(l,n),iy=corrected(m,n),iz=corrected(p,n);
    float dx=rand3(ix,iy,iz,seed+32)-.5f,dy=rand3(ix,iy,iz,seed+7)-.5f,dz=rand3(ix,iy,iz,seed+103)-.5f;
    return ((x-l)*dx+(y-m)*dy+(z-p)*dz)/std::sqrt(dx*dx+dy*dy+dz*dz+.000001f);
  };
  auto row=[&](int m,int p){return mix(corner(i,m,p),corner(i+1,m,p),u);};
  return mix(mix(row(j,k),row(j+1,k),v),mix(row(j,k+1),row(j+1,k+1),v),w);
}
int main(int argc,char**argv){
  std::string output=argc>1?argv[1]:"qa/tmp/weather/drift.raw";
  int n=argc>2?std::stoi(argv[2]):72;
  std::vector<unsigned char> data(n*n*n*4);
  #pragma omp parallel for schedule(static) num_threads(2)
  for(int k=0;k<n;k++)for(int j=0;j<n;j++)for(int i=0;i<n;i++){
    float x=(i+.5f)/n,y=(j+.5f)/n,z=(k+.5f)/n;
    float pair[2];
    float f1=cells(x,y,z,6,23548,pair);
    float f2=cells(x+.227f,y+.162f,z-.394f,12,7492);
    float f3=cells(x+.126f,y-.05f,z+.314f,23,3518);
    float g0=gradNoise(x,y,z,4,791);
    float g1=gradNoise(x+.3f,y+.512f,z,8,357);
    float g2=gradNoise(x-.113f,y+.17f,z+.392f,16,235);
    float g3=gradNoise(x+.11f,y-.416f,z,32,911);
    float coherent=(.54f*g0+.29f*g1+.128f*g2+.061f*g3);
    float billow=.61f*f1+.277f*f2+.113f*f3;
    float thread=(pair[1]-pair[0]);
    int k0=((k*n+j)*n+i)*4;
    auto byte=[](float x){return static_cast<unsigned char>(std::round(unit(x)*255.f));};
    data[k0]=byte(.521f+1.267f*coherent);
    data[k0+1]=byte(.527f+1.57f*(billow-.52f));
    data[k0+2]=byte(.44f+.78f*g1+.48f*g2+.24f*g3);
    data[k0+3]=byte(std::sqrt(unit(thread*2.59f)));
  }
  std::ofstream file(output,std::ios::binary);
  file.write((char*)data.data(),data.size());
  std::cout<<"3D periodic turbulence "<<n<<" ^3 / four channels. "<<data.size()<<" bytes\n";
  return file?0:1;
}
