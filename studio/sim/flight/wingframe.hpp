#pragma once
#include <algorithm>
#include <cmath>
using namespace std;
struct V{
  float x,y,z;
  V operator +(V a)const{return {x+a.x,y+a.y,z+a.z};}
  V operator -(V a)const{return {x-a.x,y-a.y,z-a.z};}
  V operator *(float k)const{return {x*k,y*k,z*k};}
  V& operator +=(V a){x+=a.x;y+=a.y;z+=a.z;return *this;}
  float dot(V a)const{return x*a.x+y*a.y+z*a.z;}
  float norm2()const{return dot(*this);}
  V cross(V a)const{return {y*a.z-z*a.y,z*a.x-x*a.z,x*a.y-y*a.x};}
  V unit()const{return *this*(1.f/sqrtf(max(1e-12f,norm2())));}
};
V up={0,1,0};
float sq(float x){return x*x;}
float sm(float t){t=clamp(t,0.f,1.f);return t*t*(3-2*t);}

struct Rotation{
  V v;float w;
  V apply(V p)const{return p+v.cross(v.cross(p)+p*w)*2.f;}
};
struct Action{
  V p;float size;
  Rotation q;
  float phase,stroke,trim,bank;
  float u,v,depth,height;
};
struct Stick{V a,b;float r;};
V spin(V p,float angle){
  float c=cosf(angle),s=sinf(angle);
  return {c*p.x-s*p.y,s*p.x+c*p.y,p.z};
}
V spanAxis(float rise,float sweep){
  return {sinf(sweep),sinf(rise)*cosf(sweep),cosf(rise)*cosf(sweep)};
}
float hinge(float v,float joint,float width){
  float gap=v-joint;
  return gap< -width?0.f:gap>width?gap:sq(gap+width)/(4.f*width);
}
float mixf(float a,float b,float x){return a+(b-a)*x;}

// Match the four articulated sections and flex of the primaries from
// tern.vert.glsl. These are measured centre lines, not triangle tests.
struct JointChain{
  V a,b,c,d;
  float twist,trim;
  JointChain(const Action& u,float side){
    float t=u.phase+side*.075f*u.bank;
    float flap=u.stroke,upbeat=sm((cosf(t)+.25f)/.87f);
    const float lift=.137f*u.trim+u.bank*side*.117f;
    float root=.238f+.664f*sinf(t)*flap+lift;
    float elbow=.191f+.885f*sinf(t-.394f)*flap+lift;
    float wrist=-.109f+(.99f*sinf(t-.714f)-.23f*upbeat)*flap+lift;
    float finger=-.223f+(1.028f*sinf(t-.951f)-.197f*upbeat)*flap+lift;
    a=spanAxis(root,-.137f*upbeat*flap);
    b=spanAxis(elbow,.117f*upbeat*flap);
    c=spanAxis(wrist,-.215f*upbeat*flap-.044f*(1-flap));
    d=spanAxis(finger,-.316f*upbeat*flap-.039f);
    twist=flap*cosf(t-.489f);trim=.041f*u.trim;
  }
  V at(V p,float side)const{
    float h=abs(p.z)-.018f;
    V spine=a*h+(b-a)*hinge(h,.148f,.047f)+(c-b)*hinge(h,.337f,.053f)
      +(d-c)*hinge(h,.543f,.09f);
    V z=(a+(b-a)*sm((h-.101f)/.094f)+(c-b)*sm((h-.284f)/.106f)+(d-c)*sm((h-.453f)/.18f)).unit();
    V y=z.cross({1,0,0}).unit(),x=y.cross(z);
    V rotated=spin(p,twist*(-.036f+.498f*h)+trim);
    V v=spine+x*rotated.x+y*rotated.y;
    v.z=(v.z+.018f)*side;
    return v;
  }
};
struct Form{
  Stick limbs[24];int n=0;
  V lo={1e6f,1e6f,1e6f},hi={-1e6f,-1e6f,-1e6f};
  void point(V p,float r){
    lo.x=min(lo.x,p.x-r);lo.y=min(lo.y,p.y-r);lo.z=min(lo.z,p.z-r);
    hi.x=max(hi.x,p.x+r);hi.y=max(hi.y,p.y+r);hi.z=max(hi.z,p.z+r);
  }
  void init(const Action& bird){
    n=0;lo={1e6f,1e6f,1e6f};hi={-1e6f,-1e6f,-1e6f};
    const float g=bird.size;
    float lift=-.011f*sinf(bird.phase-.53f)*bird.stroke;
    auto world=[&](V p)->V{p.y+=lift;return bird.p+bird.q.apply(p*g);};
    auto push=[&](V a,V b,float r){
      a=world(a);b=world(b);limbs[n++]={a,b,r*g};point(a,r*g);point(b,r*g);
    };
    push({-.178f,-.006f,0},{.135f,.009f,0},.048f);
    push({.134f,.009f,0},{.262f,.005f,0},.021f);
    const float flex=.163f*bird.trim+.092f*bird.stroke*sinf(bird.phase-.461f);
    for(float sign:{-1.f,1.f}){
      V end=spin({-.233f,.041f,.117f*sign},flex)+V{-.127f,0,.027f*bird.bank};
      push({-.124f,.0f,.022f*sign},end,.029f);
    }
    static const V stations[]={{-.025f,.004f,.021f},{-.054f,.012f,.148f},{-.031f,.015f,.237f},
      {.014f,.013f,.321f},{.016f,.011f,.403f},{-.004f,.008f,.47f},{-.04f,.006f,.535f},
      {-.095f,.004f,.601f},{-.155f,.003f,.66f},{-.19f,.002f,.689f}};
    static const float radius[]={.046f,.048f,.049f,.044f,.039f,.031f,.022f,.013f,.006f};
    for(float side:{-1.f,1.f}){
      JointChain chain(bird,side);
      V head=chain.at(stations[0],side);
      for(int i=1;i<10;i++){
        V v=chain.at(stations[i],side);
        push(head,v,radius[i-1]);head=v;
      }
    }
  }
  bool meets(const Form& b) const{
    return lo.x<b.hi.x&&b.lo.x<hi.x&&lo.y<b.hi.y&&b.lo.y<hi.y&&lo.z<b.hi.z&&b.lo.z<hi.z;
  }
};
float lineGap(const Stick& a,const Stick& b){
  V d=a.b-a.a,e=b.b-b.a,c=a.a-b.a;
  float u=d.dot(d),v=e.dot(e),w=d.dot(e);
  float x=d.dot(c),y=e.dot(c),det=u*v-w*w;
  float s=det>1e-18f?clamp((w*y-v*x)/det,0.f,1.f):0.f;
  float t=clamp((w*s+y)/v,0.f,1.f);
  s=clamp((w*t-x)/u,0.f,1.f);
  return (c+d*s-e*t).norm2();
}
