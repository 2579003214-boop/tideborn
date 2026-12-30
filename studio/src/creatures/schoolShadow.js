import {floor,min,max,clamp} from '../core/motion.js';

// Deep extinction field in sheared coordinates normal to the surface.
// A fish is an area of projected fins and scales, distributed over its
// eight nearest cells. The integrator can therefore include unseen fish
// above the top of the gate without submitting any of their triangles.
const W=56,H=68,D=30,S=W*H;
const inv=2.176,base=inv*inv;
export class SchoolShadow{
  constructor(count){
    this.field=new Float32Array(S*D);
    this.locations=new Float32Array(4*count);
  }
  begin(sun){
    this.dx=sun.x/Math.max(.22,sun.y);
    this.dz=sun.z/Math.max(.22,sun.y);
    this.geometric=base*.1228/Math.max(.46,sun.y);
    this.field.fill(0);
  }
  deposit(i,x,y,z,len){
    const u=clamp((x-y*this.dx)*inv+28,.01,W-1.013);
    const v=clamp((z-y*this.dz)*inv+41,.01,H-1.013);
    const w=clamp(y*inv+13,.01,D-1.013);
    const a=floor(u),b=floor(v),c=floor(w);
    const p=u-a,q=v-b,r=w-c;
    let j=a+W*b+S*c;
    const area=len*len*this.geometric;
    const f=this.field,loc=this.locations;
    loc[i]=j;loc[i+1]=p;loc[i+2]=q;loc[i+3]=r;
    const l=area*(1-p),h=area*p;
    const A=l*(1-q),B=h*(1-q),C=l*q,E=h*q;
    f[j]+=A*(1-r); f[j+1]+=B*(1-r);
    f[j+W]+=C*(1-r);f[j+W+1]+=E*(1-r);
    j+=S;
    f[j]+=A*r;f[j+1]+=B*r;
    f[j+W]+=C*r;f[j+W+1]+=E*r;
  }
  sum(){
    const f=this.field;
    for(let i=f.length-1-S;i>=0;i--)f[i]+=f[i+S];
  }
  shade(i){
    const f=this.field,loc=this.locations;
    let j=loc[i]+S;
    if(j>=f.length-S)return 1;
    const p=loc[i+1],q=loc[i+2],r=loc[i+3];
    const a=f[j]+p*(f[j+1]-f[j]);
    const b=f[j+W]+p*(f[j+1+W]-f[j+W]);
    j+=S;
    const c=f[j]+p*(f[j+1]-f[j]);
    const d=f[j+W]+p*(f[j+1+W]-f[j+W]);
    const optical=(a+q*(b-a))*(1-r)+(c+q*(d-c))*r;
    return .181+.819*Math.exp(-optical*1.176);
  }
}
