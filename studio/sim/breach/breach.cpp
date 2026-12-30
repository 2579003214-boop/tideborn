// Simulate the entire passage through the free surface, writing only
// displacements and sparse Lagrangian tracks for the real-time film.
#include "liquid.hpp"
using namespace sea;
int main(int argc,char **argv) {
  Options o;
  try {
    for(int i=1;i<argc;i++){
      std::string line=argv[i];
      auto a=line.find('=');
      if(a==line.npos)throw std::runtime_error("Expected key=value");
      auto key=line.substr(0,a),v=line.substr(a+1);
      if(key=="out")o.name=v;
      else if(key=="hull")o.path=v;
      else if(key=="h")o.spacing=std::stof(v);
      else if(key=="flip")o.ratio=std::stof(v);
      else if(key=="drag")o.drag=std::stof(v);
      else if(key=="g")o.g=std::stof(v);
      else if(key=="wind")o.wind=std::stof(v);
      else if(key=="quill")o.quill=std::stoi(v);
      else if(key=="tension")o.tension=std::stof(v);
      else if(key=="cfl")o.cfl=std::stof(v);
      else if(key=="start")o.start=std::stof(v);
      else if(key=="end")o.end=std::stof(v);
      else if(key=="fps")o.fps=std::stof(v);
      else if(key=="relax")o.relax=std::stof(v);
      else if(key=="tol")o.tol=std::stof(v);
      else if(key=="iters")o.maxIter=std::stoi(v);
      else if(key=="keep")o.keep=std::stoi(v);
      else if(key=="seed")o.seed=std::stoi(v);
      else if(key=="sub")o.sub=std::stoi(v);
      else throw std::runtime_error("Unsupported option: "+key);
    }
    if(o.spacing<.055f||o.spacing>1.f||o.keep<1||o.sub<1||o.sub>3||o.start>=o.end||o.cfl<=0||o.fps<2)throw std::runtime_error("Bad simulation settings");
    Sea sim(o);
    sim.run();
  }catch(std::exception &e){std::cerr<<e.what()<<"\n";return 1;}
}
