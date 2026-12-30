uniform sampler2D tMotion;
void main(){
  ivec2 from=ivec2(gl_FragCoord.xy)*8;
  ivec2 edge=ivec2(uScreen)-1;
  vec4 best=vec4(0.);
  for(int y=0;y<8;y++)for(int x=0;x<8;x++){
    vec4 q=texelFetch(tMotion,min(edge,from+ivec2(x,y)),0);
    if(q.z>best.z)best=q;
  }
  color=best;
}
