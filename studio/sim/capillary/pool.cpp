// TIDEBORN. Axisymmetric free surface dynamics of a small, fast drop.
// This program writes geometry (signed distances), never image frames.
// All lengths are expressed in droplet radii. Pressure uses a staggered
// cylindrical finite-volume stencil with sub-cell free-surface boundaries.
#include <algorithm>
#include <array>
#include <chrono>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <fstream>
#include <iostream>
#include <limits>
#include <stdexcept>
#include <string>
#include <vector>

using std::abs;
using std::min;
using std::max;
using std::sqrt;
using Field=std::vector<double>;
using Mask=std::vector<unsigned char>;

template<class T> inline T sq(T x){return x*x;}
inline double mix(double a,double b,double t){return a+(b-a)*t;}
inline double unit(double x){return std::clamp(x,0.,1.);}
inline double smooth(double x){x=unit(x);return x*x*(3.-2.*x);}
inline double cubic(double a,double b,double c,double d,double t) {
  const double p=b+.5*t*(c-a+t*(2.*a-5.*b+4.*c-d+t*(3.*(b-c)+d-a)));
  return std::clamp(p,min(b,c),max(b,c));
}
struct Config {
  int cells=22, frames=216;
  double radius=10.,bottom=-5.,ceiling=8.,end=8.0;
  double speed=5.45,gravity=1.15,sigma=.133,aspect=1.;
  double cfl=.72,visc=.0015,tolerance=3.e-6;
  double height=1.34, depthCorrection=.0;
  int renorm=4;
  std::string name="water";
};
struct Pool {
  Config c;
  int nr,ny,w,size,fluidTop=0;
  Field u,v,phi,work,tmp,uNew,vNew,precon,p,dia,rr,up,rhs,az,z,res,cg,curv,invThetaU,invThetaV;
  Mask valid,newValid,lock;
  std::vector<int> wet;
  double h,invH,t=0.,volume0=0.,maxSpeed=0.,stepTime=0.,dt=0.;
  int frame=0,step=0,iterations=0;
  std::ofstream geo,log;
  std::chrono::steady_clock::time_point start=std::chrono::steady_clock::now();

  Pool(Config config):c(config){
    h=1./c.cells;invH=c.cells;
    nr=std::lround(c.radius*invH);
    ny=std::lround((c.ceiling-c.bottom)*invH);
    w=nr+2; size=w*(ny+2);
    for(Field* a : {&u,&v,&phi,&work,&tmp,&uNew,&vNew,&precon,&p,&dia,&rr,&up,&rhs,&az,&z,&res,&cg,&curv,&invThetaU,&invThetaV})a->assign(size,0.);
    for(Mask* a:{&valid,&newValid,&lock})a->assign(size,0);
    wet.reserve(nr*ny);
    geo.open(c.name+".pool",std::ios::binary);log.open(c.name+".csv");
    if(!geo.good()||!log.good())throw std::runtime_error("Could not create output");
    const int32_t header[4]={0x45564944,nr,ny,c.frames};
    const double basis[5]={h,c.bottom,c.end,c.radius,c.height};
    geo.write((const char*)header,sizeof(header));
    geo.write((const char*)basis,sizeof(basis));
    log<<"sample,time,step,dt,iterations,speed,volume,axisHeight,crest,rimRadius,low,elapsed\n";
    for(int j=1;j<=ny;j++)for(int i=1;i<=nr;i++){
      const int k=i+j*w;
      const double r=(i-.5)*h,y=c.bottom+(j-.5)*h;
      double drop=sqrt(c.aspect*r*r+sq((y-c.height)/c.aspect))-1.;
      phi[k]=min(y,drop);
      const double yface=y-.5*h;
      v[k]=(yface>c.height*.13&&sqrt(c.aspect*r*r+sq((yface-c.height)/c.aspect))<1.+2*h)?-c.speed:0.;
    }
    ghostPhi();
    volume0=volume();
    wallVelocity();
    extend(u,1);extend(v,w);
  }

  void ghostScalar(Field &f) {
    for(int j=1;j<=ny;j++){
      const int k=j*w;
      f[k]=f[k+1]; f[k+nr+1]=f[k+nr];
    }
    for(int i=0;i<=nr+1;i++){
      f[i]=f[i+w];f[i+(ny+1)*w]=f[i+ny*w];
    }
  }
  void ghostPhi() {
    ghostScalar(phi);
    for(int i=0;i<=nr+1;i++){
      phi[i]=phi[i+w]-h;phi[i+(ny+1)*w]=phi[i+ny*w]+h;
    }
  }
  void wallVelocity(){
    for(int j=1;j<=ny;j++){
      const int k=j*w;
      u[k+1]=u[k+nr+1]=0.;u[k]=-u[k+2];
      v[k]=v[k+1];v[k+nr+1]=v[k+nr];
    }
    for(int i=0;i<=nr+1;i++){
      u[i]=u[i+w];u[i+(ny+1)*w]=u[i+ny*w];
      v[i+w]=v[i+(ny+1)*w]=0.;v[i]=-v[i+w*2];
    }
  }
  double volume() const {
    double sum=0.;
    for(int j=1;j<=ny;j++)for(int i=1;i<=nr;i++){
      int k=i+j*w;
      const double s=phi[k]*invH;
      if(s<.5)sum+=(i-.5)*unit(.5-s);
    }
    return sum*h*h*h*6.283185307179586;
  }

  // Extend liquid velocities to a small air band before backtracing.
  void extend(Field &f,int stride) {
    std::fill(valid.begin(),valid.end(),0);
    int maxJ=1;
    for(int j=1;j<=ny;j++)for(int i=1;i<=nr;i++){
      const int k=j*w+i;
      valid[k]=min(phi[k],phi[k-stride])<0.;
      if(valid[k])maxJ=j;else f[k]=0.;
    }
    for(int layer=0;layer<6;layer++){
      const int top=min(ny,maxJ+layer+1);
      newValid=valid;
      for(int j=1;j<=top;j++)for(int i=1;i<=nr;i++){
        const int k=j*w+i;
        if(valid[k])continue;
        const int count=valid[k-1]+valid[k+1]+valid[k-w]+valid[k+w];
        if(count){
          f[k]=(valid[k-1]*f[k-1]+valid[k+1]*f[k+1]+valid[k-w]*f[k-w]+valid[k+w]*f[k+w])/count;
          newValid[k]=1;
        }
      }
      valid.swap(newValid);
    }
  }

  double interp(const Field &f, double x,double y) const {
    x=std::clamp(x,.0,nr+.999999);
    y=std::clamp(y,.0,ny+.999999);
    const int i=int(x),j=int(y),k=i+j*w;
    return mix(mix(f[k],f[k+1],x-i),mix(f[k+w],f[k+w+1],x-i),y-j);
  }
  double spline(const Field& f,double x,double y) const {
    if(x<1||x>=nr||y<1||y>=ny)return interp(f,x,y);
    const int i=int(x),j=int(y);
    const double tx=x-i;
    const double *p0=&f[i+w*j];
    const auto row=[&](const double *b){return cubic(b[-1],b[0],b[1],b[2],tx);};
    return cubic(row(p0-w),row(p0),row(p0+w),row(p0+w*2),y-j);
  }
  double advect(const Field &q,int i,int j,double offX=0.,double offY=0.) const {
    const double x=i-offX,y=j-offY,d=dt*invH;
    const double a=x-.5*d*interp(u,x+.5,y),b=y-.5*d*interp(v,x,y+.5);
    return spline(q,i-d*interp(u,a+.5,b),j-d*interp(v,a,b+.5));
  }
  void transport() {
    const double nu=min(.12,c.visc*dt*invH*invH);
    for(int j=1;j<=ny;j++)for(int i=1;i<=nr;i++){
      const int k=j*w+i;
      if(phi[k]>6*h){work[k]=phi[k];uNew[k]=vNew[k]=0.;continue;}
      work[k]=abs(phi[k])<5*h?advect(phi,i,j):phi[k];
      if(phi[k]>4*h){uNew[k]=vNew[k]=0.;continue;}
      double a=advect(u,i,j,.5,0.);
      double b=advect(v,i,j,0.,.5);
      const double decay=1.-dt*1.6*smooth(((i-.5)*h-c.radius*.74)/(.26*c.radius));
      if(nu>0.){
        a+=nu*(u[k-1]+u[k+1]+u[k-w]+u[k+w]-4.*u[k]+(u[k+1]-u[k-1])/(2.*max(1,i-1))-u[k]/sq(max(1,i-1)));
        b+=nu*(v[k-1]+v[k+1]+v[k-w]+v[k+w]-4.*v[k]+(v[k+1]-v[k-1])/(2.*i-1.));
      }
      uNew[k]=i>1?a*decay:0.;
      vNew[k]=j>1?b*decay-c.gravity*dt:0.;
    }
    phi.swap(work);u.swap(uNew);v.swap(vNew);
    wallVelocity();ghostPhi();
  }

  void distance(){
    // Solve |grad phi|=1 in each of the two phases. The subcell distance
    // to the interface is frozen before the fast sweeps to prevent drift.
    std::fill(lock.begin(),lock.end(),0);
    std::fill(tmp.begin(),tmp.end(),1000.);
    for(int j=1;j<=ny;j++)for(int i=1;i<=nr;i++){
      const int k=j*w+i; const double f=phi[k];
      const bool liquid=f<0.;
      const auto edge=[&](int n){return ((phi[n]<0.)!=liquid)?abs(f/(f-phi[n])):1000.;};
      const double r=min(edge(k-1),edge(k+1)),a=min(edge(k-w),edge(k+w));
      if(min(r,a)<1.01){
        lock[k]=1;
        tmp[k]=r*a/sqrt(r*r+a*a+1.e-18);
        // A smooth interface with only one axis crossing still needs a
        // normal-distance correction on sloping cells.
        if(max(r,a)>2.){
          const double g=.5*invH*sqrt(sq(phi[k+1]-phi[k-1])+sq(phi[k+w]-phi[k-w]));
          if(g>.60 && g<1.62)tmp[k]=min(tmp[k],abs(f)*invH/g);
        }
      }
    }
    for(int sy : {1,-1})for(int sx : {1,-1}){
      for(int j=sy>0?1:ny;j>=1&&j<=ny;j+=sy)
      for(int i=sx>0?1:nr;i>=1&&i<=nr;i+=sx){
        const int k=j*w+i;
        if(lock[k])continue;
        const double a=min(tmp[k-w],tmp[k+w]), b=min(tmp[k-1],tmp[k+1]);
        if(min(a,b)>120.)continue;
        const double d=abs(a-b);
        const double dist=d>=1.?min(a,b)+1.:.5*(a+b+sqrt(2.-d*d));
        tmp[k]=min(dist,tmp[k]);
      }
    }
    for(int j=1;j<=ny;j++)for(int i=1;i<=nr;i++){
      const int k=j*w+i;
      phi[k]=std::copysign(max(1.e-8,tmp[k])*h,phi[k]);
    }
    ghostPhi();
  }
  void curvature(){
    // Only smooth the field used for the pressure jump. Never blur the
    // actual surface to hide instabilities.
    tmp=phi;
    for(int run=0;run<2;run++){
      for(int j=1;j<=ny;j++)for(int i=1;i<=nr;i++){
        const int k=j*w+i;
        work[k]=.5*tmp[k]+.125*(tmp[k-1]+tmp[k+1]+tmp[k-w]+tmp[k+w]);
      }
      tmp.swap(work);ghostScalar(tmp);
    }
    std::fill(curv.begin(),curv.end(),0.);
    for(int j=1;j<=ny;j++)for(int i=1;i<=nr;i++){
      const int k=j*w+i; if(abs(phi[k])>3.5*h)continue;
      const double px=(tmp[k+1]-tmp[k-1])*.5, py=(tmp[k+w]-tmp[k-w])*.5;
      const double pxx=tmp[k+1]+tmp[k-1]-2.*tmp[k], pyy=tmp[k+w]+tmp[k-w]-2.*tmp[k];
      const double pxy=(tmp[k+w+1]+tmp[k-w-1]-tmp[k+w-1]-tmp[k-w+1])*.25;
      const double g2=max(.015*h*h,px*px+py*py);
      const double div=((py*py*pxx+px*px*pyy-2.*px*py*pxy)/g2+px/(i-.5))/sqrt(g2);
      curv[k]=std::clamp(div,-1.16,1.16)*invH;
    }
    ghostScalar(curv);
  }
  // A small global Lagrange multiplier corrects the volume lost or
  // gained by Eulerian backtracing. Account for cylindrical area. Limit
  // the shift so a topology change cannot launch a numerical wave.
  void conserve(){
    if(c.depthCorrection<=0.)return;
    double sum=0.;
    std::vector<std::array<double,2>> sites;
    sites.reserve(7*nr);
    for(int j=1;j<=ny;j++)for(int i=1;i<=nr;i++){
      const int k=i+j*w;
      double a=phi[k]*invH;
      if(a<-.9)sum+=i-.5;
      else if(a<.9)sites.push_back({.5-a,i-.5});
    }
    const double target=volume0/(6.283185307179586*h*h*h)-sum;
    double lower=-.039,upper=.039;
    for(int run=0;run<16;run++){
      double step=.5*(lower+upper),q=0.;
      for(const auto& s:sites)q+=s[1]*unit(s[0]-step);
      if(q>target)lower=step;
      else upper=step;
    }
    double delta=.5*(lower+upper)*h*unit(c.depthCorrection);
    for(int j=1;j<=ny;j++)for(int i=1;i<=nr;i++){
      const int k=i+j*w;
      if(abs(phi[k])<4.5*h)phi[k]+=delta*smooth((4.5-abs(phi[k])*invH)/2.75);
    }
    ghostPhi();
  }
  inline double theta(double a,double b) const {return std::clamp(a/(a-b),.06,1.);}
  double pressureBC(int wetCell,int dryCell) const {
    const double f=theta(phi[wetCell],phi[dryCell]);
    return mix(curv[wetCell],curv[dryCell],f)*c.sigma*dt*invH;
  }
  void equations(){
    wet.clear();
    std::fill(rr.begin(),rr.end(),0.);
    std::fill(up.begin(),up.end(),0.);
    std::fill(p.begin(),p.end(),0.);
    std::fill(precon.begin(),precon.end(),0.);
    for(int j=1;j<=ny;j++)for(int i=1;i<=nr;i++){
      const int k=i+j*w;
      if(phi[k]>=0.)continue;
      wet.push_back(k);
      const double r=i-.5;
      double b=-((i*u[k+1]-(i-1.)*u[k])+r*(v[k+w]-v[k]));
      double d=0.;
      const auto face=[&](int n,double weight){
        if(phi[n]<0.){d+=weight;return -weight;}
        const double a=weight/theta(phi[k],phi[n]);
        d+=a; b+=a*pressureBC(k,n);
        return .0;
      };
      if(i>1)face(k-1,i-1.);
      if(i<nr)rr[k]=face(k+1,i);
      if(j>1)face(k-w,r);
      if(j<ny)up[k]=face(k+w,r);
      dia[k]=d;rhs[k]=b;
    }
    // Modified incomplete Cholesky factor. Cylindrical area weights keep A symmetric.
    const double tau=.965;
    for(const int k:wet) {
      const double a=rr[k-1]*precon[k-1],b=up[k-w]*precon[k-w];
      double e=dia[k]-a*a-b*b-tau*(a*up[k-1]*precon[k-1]+b*rr[k-w]*precon[k-w]);
      if(e<.23*dia[k])e=dia[k];
      precon[k]=1./sqrt(max(1.e-20,e));
    }
  }
  double precondition(){
    for(const int k:wet){
      tmp[k]=(res[k]-rr[k-1]*precon[k-1]*tmp[k-1]-up[k-w]*precon[k-w]*tmp[k-w])*precon[k];
    }
    double dot=0.;
    for(auto it=wet.rbegin();it!=wet.rend();++it){
      const int k=*it;
      z[k]=(tmp[k]-precon[k]*(rr[k]*z[k+1]+up[k]*z[k+w]))*precon[k];
      dot+=z[k]*res[k];
    }
    return dot;
  }
  void project(){
    curvature();
    equations();
    double b2=0.;
    for(int k:wet){res[k]=rhs[k]; b2+=sq(rhs[k]);}
    const double tol=max(1.e-24,b2*sq(c.tolerance));
    double rho=precondition();
    for(int k:wet)cg[k]=z[k];
    iterations=0;
    while(iterations<320 && rho>1.e-26){
      ++iterations;
      double denom=0.;
      for(int k:wet){
        az[k]=dia[k]*cg[k]+rr[k]*cg[k+1]+rr[k-1]*cg[k-1]+up[k]*cg[k+w]+up[k-w]*cg[k-w];
        denom+=az[k]*cg[k];
      }
      if(denom<=0.)break;
      const double alpha=rho/denom;
      double sum=0.;
      for(int k:wet){p[k]+=alpha*cg[k];res[k]-=alpha*az[k];sum+=res[k]*res[k];}
      if(sum<tol)break;
      const double r2=precondition(), beta=r2/rho;
      for(int k:wet)cg[k]=z[k]+beta*cg[k];
      rho=r2;
    }
    const auto gradient=[&](int a,int b){
      if(phi[a]<0.&&phi[b]<0.)return p[b]-p[a];
      if(phi[a]<0.)return (pressureBC(a,b)-p[a])/theta(phi[a],phi[b]);
      if(phi[b]<0.)return (p[b]-pressureBC(b,a))/theta(phi[b],phi[a]);
      return 0.;
    };
    for(int j=1;j<=ny;j++)for(int i=1;i<=nr;i++){
      const int k=j*w+i;
      if(i>1)u[k]-=gradient(k-1,k);
      if(j>1)v[k]-=gradient(k-w,k);
    }
    wallVelocity();extend(u,1);extend(v,w);wallVelocity();
  }
  void advance(double until){
    while(t<until-1.e-11){
      maxSpeed=.15;
      for(int i=0;i<size;i++)maxSpeed=max({maxSpeed,abs(u[i]),abs(v[i])});
      if(maxSpeed>120.||!std::isfinite(maxSpeed))throw std::runtime_error("Unstable surface");
      const double adv=c.cfl*h/maxSpeed;
      const double capillary=.55*sqrt(h*h*h/max(1.e-7,c.sigma*3.141593));
      dt=min({until-t,adv,capillary,.015});
      if(until-t<dt*1.4 && until-t>dt)dt=.5*(until-t);
      transport();
      if(step%c.renorm==0)distance();
      conserve();
      project();
      t+=dt;++step;
    }
  }
  void save(){
    const double elapsed=std::chrono::duration<double>(std::chrono::steady_clock::now()-start).count();
    const double vol=volume()-volume0;
    double crest=-c.radius,axis=-c.radius,low=c.ceiling,rim=0.;
    std::vector<float> sdf(nr*ny);
    for(int j=1;j<=ny;j++)for(int i=1;i<=nr;i++){
      const int k=i+j*w;
      sdf[(j-1)*nr+i-1]=float(phi[k]);
      if(phi[k]<0.&&phi[k+w]>=0.){
        const double y=(j-.5+theta(phi[k],phi[k+w]))*h+c.bottom;
        if(y>crest){crest=y;rim=(i-.5)*h;}
        if(i==1)axis=y;
        low=min(low,y);
      }
    }
    geo.write((const char*)sdf.data(),sdf.size()*sizeof(float));
    log<<frame<<","<<t<<","<<step<<","<<dt<<","<<iterations<<","<<maxSpeed<<","<<vol
       <<","<<axis<<","<<crest<<","<<rim<<","<<low<<","<<elapsed<<"\n";
    if(frame%6==0||frame==c.frames-1){
      log.flush();geo.flush();
      std::printf("%4d / %d    %7.3f   top %6.3f   axis %6.3f    dV %8.4f    %d steps     %.2f s\n",
        frame,c.frames-1,t,crest,axis,vol,step,elapsed);
      std::fflush(stdout);
    }
  }
  void run(){
    distance();
    for(frame=0;frame<c.frames;frame++){
      advance(c.end*frame/(c.frames-1));
      save();
    }
  }
};
int main(int argc,char **argv){
  try {
    Config c;
    for(int i=1;i<argc;i++){
      auto arg=std::string(argv[i]);
      auto idx=arg.find('=');
      if(idx==std::string::npos)throw std::runtime_error("Expected key=value");
      auto key=arg.substr(0,idx), val=arg.substr(idx+1);
      if(key=="out")c.name=val;
      else if(key=="res")c.cells=std::stoi(val);
      else if(key=="frames")c.frames=std::stoi(val);
      else if(key=="speed")c.speed=std::stod(val);
      else if(key=="aspect")c.aspect=std::stod(val);
      else if(key=="height")c.height=std::stod(val);
      else if(key=="gravity")c.gravity=std::stod(val);
      else if(key=="sigma")c.sigma=std::stod(val);
      else if(key=="visc")c.visc=std::stod(val);
      else if(key=="volume")c.depthCorrection=std::stod(val);
      else if(key=="cfl")c.cfl=std::stod(val);
      else if(key=="renorm")c.renorm=std::stoi(val);
      else if(key=="ceiling")c.ceiling=std::stod(val);
      else if(key=="bottom")c.bottom=std::stod(val);
      else if(key=="radius")c.radius=std::stod(val);
      else if(key=="end")c.end=std::stod(val);
      else if(key=="tol")c.tolerance=std::stod(val);
      else throw std::runtime_error("Unknown argument: "+key);
    }
    if(c.cells<6||c.cells>256||c.frames<2||c.sigma<0.||c.end<=0.||c.renorm<=0)
      throw std::runtime_error("Invalid config");
    Pool(c).run();
    return 0;
  }catch(const std::exception &e){
    std::cerr<<e.what()<<"\n";return 1;
  }
}
