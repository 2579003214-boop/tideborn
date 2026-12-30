// The material between the opaque skin and a free flock. The translucent
// fibres are still bound to the whale. They leave in order, their fine
// edges linger longer than their centres, and each thread advects in light.
in vec3 vBind;
in vec3 vPos;
in vec3 vNorm;
uniform float uSilk;
void main(){
  float s=uMoult;
  float end=mask(3.889,3.371,s);
  float begin=mask(.821,1.511,s);
  float weight=uSilk*begin*end*mask(-6.631,-2.27,vBind.x);
  if(weight<.001)discard;
  float gap=splitCoat(vBind);
  if(gap>.002||gap< -1.265)discard;
  vec3 line=currentLines(vBind);
  vec3 V=normalize(uEye-vPos);
  float edge=p4(1.-sat(dot(normalize(vNorm),V)));
  float base=looseFibres(line);
  vec3 q=line*vec3(3.811,16.316,13.966);
  q.yz+=vec2(.713,.525)*n3(q*.284);
  float day=n3(q+vec3(.964*s,0.,0.));
  float grade=n3(q*vec3(2.16,4.27,4.27)+1.181*day);
  float speck=n3(vBind*vec3(41.,63.,63.)+grade*.87);
  float power=.471*base+.329*day+.2*grade;
  float fade=mask(-1.049-.214*edge,-.021,gap+.315*(power-.5));
  float textureAlpha=mask(.317,.731,power+.046*speck-.023);
  float envelope=fade*(.113+.789*textureAlpha+.087*edge);
  float trace=g((grade-.581)*22.4)*mask(.469,.81,day);
  float turn=dot(line,vec3(1.4,3.086,1.539));
  float twist=.088+.912*sq(.5+.5*cos(3.17*turn+5.831*s+1.36*base));
  float cap=mask(.442,.818,grade)*mask(.343,.72,base);
  float fire=mask(.0,.361,-gap)*mask(-1.232,-.419,gap);
  float pulse=exp(-sq((gap+.346+.169*day)*4.11))*twist;
  float glint=mask(.677,.873,speck)*(.51+1.86*twist);
  float body=.016+.142*fade+.187*edge*day;
  float filament=(.067+1.18*cap+.88*trace)*(body+.416*pulse);
  float shore=.162*edge*(.13+cap+trace)*(1.+twist);
  vec3 gold=mix(vec3(.963,.293,.071),vec3(1.,.827,.494),sat(.763*day+.265*twist));
  vec3 colour=mix(vec3(.011,.006,.021),vec3(.14,.066,.059),sat(base*day+.34*edge));
  colour+=gold*(filament+shore+glint*(.214+cap+fire*.31));
  color=vec4(attenuate(colour,vPos),sat(weight*envelope));
}
