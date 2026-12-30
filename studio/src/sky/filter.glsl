uniform sampler2D tCloudLight;
uniform vec4 uWeatherGrid;
void main(){
  vec2 px=uWeatherGrid.zw;
  float width=mix(1.39,.94,mask(.12,.62,vUv.y));
  vec2 e=vec2(1.,0.)*px*width;
  vec2 n=vec2(0.,1.)*px*width;
  vec4 a=texture(tCloudLight,vUv);
  vec4 cross4=texture(tCloudLight,vUv+.92*e)+texture(tCloudLight,vUv-.92*e)
    +texture(tCloudLight,vUv+.92*n)+texture(tCloudLight,vUv-.92*n);
  vec4 corner4=texture(tCloudLight,vUv+1.23*e+1.12*n)+texture(tCloudLight,vUv-1.23*e+1.12*n)
    +texture(tCloudLight,vUv+1.23*e-1.12*n)+texture(tCloudLight,vUv-1.23*e-1.12*n);
  vec4 sum=a*.214+cross4*.1315+corner4*.065;
  color=sum;
}
