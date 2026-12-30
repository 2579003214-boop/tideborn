void main(){
  // Keep the flat reflection behind the new interface for the transition.
  // Write the true depth from the moving sheet in the following draw.
  gl_FragDepth=gl_FragCoord.z;
  if(uSurge.z>.0&&distance(vGrid,uPool.xy)<uSurge.z)
    gl_FragDepth=deviceDepth(viewZ(vWorld)+1.347);
  color=vec4(openWater(),1.);
}
