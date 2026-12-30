// Make an ordered *circular* sequence for rotating samples along a ray.
// Random exchanges minimize the local Fourier energy of the first few
// harmonics of the phases. Both distance and phase wrap at the tile seam.
// Input / output are sequences of numbers, independent of scene and time.
// g++ -O3 -std=c++17 strata.cpp -o strata
// strata samples.bin 1.25 1.45 640 2535832
#include <algorithm>
#include <array>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <random>
#include <vector>
#include <fstream>
constexpr int S=128, count=S*S;
using Byte=uint8_t;
struct Kernel {int dx, dy; float weight;};
std::vector<Kernel> cells;
std::array<Byte,count> seq;
std::array<float,256> wave;
std::array<std::array<uint16_t,100>,count> other;
int main(int argc,char** argv) {
  if(argc!=6) return 1;
  const double sigma=std::atof(argv[2]),alpha=std::atof(argv[3]);
  const int sweeps=std::atoi(argv[4]);
  std::mt19937 gen(unsigned(std::atoi(argv[5])));
  if(sigma<.75 || sigma>2.2 || alpha<.25 || sweeps<1) return 2;
  for(int m=0;m<256;m++){
    double c=0.;
    for(int k=1;k<=30;k++){
      const double window=std::exp(-std::pow(k/13.0,2));
      c+=std::cos(6.283185307179586*k*m/256.)*window*std::pow(double(k),-alpha);
    }
    wave[m]=float(c);
  }
  const int radius=std::min(5,int(std::ceil(3*sigma)));
  for(int j=-radius;j<=radius;j++) for(int i=-radius;i<=radius;i++){
    const int d=i*i+j*j;
    if(d>radius*radius || d==0) continue;
    cells.push_back({i,j,float(std::exp(-.5*d/(sigma*sigma)))});
  }
  if(cells.size()>100) return 3;
  for(int i=0;i<count;i++){
    seq[i]=i&255;
    for(int j=0;j<(int)cells.size();j++) {
      auto k=cells[j];
      other[i][j]=((i+k.dx)&127)+((((i>>7)+k.dy)&127)<<7);
    }
  }
  for(int i=count-1;i>0;i--)std::swap(seq[i],seq[gen()%(i+1)]);
  auto energy=[](){
    double out=0.;
    for(int i=0;i<count;i++) for(int j=0;j<(int)cells.size();j++)
      out+=cells[j].weight*wave[(seq[i]-seq[other[i][j]])&255];
    return out/count;
  };
  double begin=energy();
  // Allow global exchanges at first. At the end, fine exchanges near
  // existing values improve the stratification without erasing it.
  for(int s=0;s<sweeps;s++){
    const double p=s/double(sweeps);
    const float temp=float(.54*std::exp(-6.72*p));
    for(int m=0;m<count;m++) {
      const int a=gen()&(count-1), b=gen()&(count-1);
      const int va=seq[a],vb=seq[b];
      if(va==vb)continue;
      float diff=0.;
      const auto& n=other[a];const auto& r=other[b];
      for(int j=0;j<(int)cells.size();j++){
        const int ca=seq[n[j]],cb=seq[r[j]];
        diff+=cells[j].weight*((wave[(vb-ca)&255]-wave[(va-ca)&255])
                  +(wave[(va-cb)&255]-wave[(vb-cb)&255]));
      }
      int dx=std::abs((a&127)-(b&127)),dy=std::abs((a>>7)-(b>>7));
      dx=std::min(dx,S-dx);dy=std::min(dy,S-dy);
      if(dx*dx+dy*dy<=radius*radius){
        const double w=std::exp(-.5*(dx*dx+dy*dy)/(sigma*sigma));
        diff+=float(2*w*(wave[(va-vb)&255]-wave[0]));
      }
      if(diff<=0 || (diff<18*temp && (gen()+.5)/4294967296.<std::exp(-diff/temp)))
        std::swap(seq[a],seq[b]);
    }
  }
  printf("strata %.4f %.4f %d, %.8f -> %.8f\n",sigma,alpha,sweeps,begin,energy());
  std::ofstream out(argv[1],std::ios::binary);
  out.write(reinterpret_cast<char*>(seq.data()),seq.size());
  return out?0:1;
}
