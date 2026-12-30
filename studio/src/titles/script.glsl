uniform vec4 uPen;
const vec2 PAPER=vec2(2388.,1340.);
float brush(vec2 st,float tremor){
  vec2 q=(st-.5)*PAPER/1340.;
  float radius=length(q*vec2(1.,.78));
  float seal=mask(.062,.021,abs(st.x-.5));
  float line=mask(.824,.864,st.y);
  float entrance=.078+.41*radius+.127*(st.y-.33)
    +.216*(tremor-.51)+.023*sin(17.*st.y+4.1*st.x)
    -.144*mask(.14,.062,st.x)-.052*mask(.832,.947,st.x);
  float engraving=.472+.181*abs(st.x-.454)+.033*(tremor-.5);
  return mix(entrance-.174*seal,engraving,line);
}
vec2 paperPoint(vec2 st){return (st-.5)*PAPER*(uPen.z/1340.)*vec2(1.,-1.);}
