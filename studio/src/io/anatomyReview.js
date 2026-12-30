import * as T from 'three';
import {whaleMesh} from '../creatures/whaleMesh.js';
import {Skeleton,posture} from '../creatures/skeleton.js';
import skinning from '../creatures/skinning.glsl';
import {journey} from '../shots/currentRider.js';
import {timeline} from '../shots/timeline.js';
import {accompanying} from '../creatures/companions.js';
import {V,DEG,clamp,TAU} from '../core/motion.js';

export function review(canvas,params) {
  const r=new T.WebGLRenderer({canvas,alpha:false,antialias:true,powerPreference:'high-performance'});
  const obj=new T.Scene();
  const camera=new T.PerspectiveCamera(29,1,.01,1000);
  const skeleton=new Skeleton();
  const mesh=whaleMesh(+(params.get('lod')||'1'));
  const mat=new T.ShaderMaterial({
    uniforms:{
      uSkeleton:{value:skeleton.texture},uMode:{value:0},
    },
    vertexShader:skinning+`
    attribute vec4 rig;
    varying vec3 vNormal,vPosition;
    varying vec2 vUv;
    varying vec4 vRig;
    void main(){
      vRig=rig;
      vUv=uv;
      mat4 deform=living(rig.x,position);
      vNormal=normalize(mat3(modelMatrix*deform)*normal);
      vPosition=(modelMatrix*deform*vec4(position,1.)).xyz;
      gl_Position=projectionMatrix*viewMatrix*vec4(vPosition,1.);
    }`,
    fragmentShader:`
    uniform float uMode;
    varying vec3 vNormal,vPosition;
    varying vec2 vUv;
    varying vec4 vRig;
    void main(){
      vec3 N=normalize(vNormal);
      vec3 V=normalize(cameraPosition-vPosition);
      vec3 R=reflect(-V,N);
      vec3 L=normalize(vec3(.38,.77,.58));
      vec3 H=normalize(L+V);
      float diff=max(0.,dot(L,N));
      float edge=pow(1.-clamp(dot(N,V),0.,1.),3.);
      float spec=pow(max(dot(H,N),.0),60.);
      vec3 c=(.127+.135*N.y+.53*diff)*vec3(1.,.979,.959);
      c+=vec3(.22,.3,.4)*edge+.23*spec+.095*max(-N.z,0.);
      if(uMode==1.)c=vec3(.01);
      if(uMode==2.)c=(cos(28.*R.y+8.*R.z)>0.?vec3(.94):vec3(.11));
      if(uMode==3.)c=.5+.39*sin(vec3(.21,.66,1.)*vRig.x*1.18);
      if(uMode==4.)c=vec3(.14,.42,.49);
      gl_FragColor=vec4(sqrt(max(vec3(0),c)),1.);
    }`
  });
  const animal=new T.Mesh(mesh,mat);
  animal.frustumCulled=false;
  obj.add(animal);
  let az=+(params.get('az')||0), alt=+(params.get('alt')||0);
  let distance=+(params.get('d')||19.0);
  const target=V(...(params.get('look')||'-1.86,0,0').split(',').map(Number));
  let t=+(params.get('t')||0), rate=0, last=performance.now();
  let mode=+(params.get('mode')||0);
  const get=(key,def=0)=>params.has(key)?Number(params.get(key)):def;
  function draw(now=performance.now()){
    const w=innerWidth, h=innerHeight;
    if(canvas.width!==w||canvas.height!==h){
      r.setSize(w,h,false);
      camera.aspect=w/h;
      camera.updateProjectionMatrix();
    }
    mat.uniforms.uMode.value=mode;
    mat.wireframe=mode===4;
    r.setClearColor(mode===1?0xf8f9fb:mode===4?0x010507:0x303a42);
    const a=az*DEG, b=alt*DEG;
    camera.position.set(Math.sin(a)*Math.cos(b),Math.sin(b),Math.cos(a)*Math.cos(b))
      .multiplyScalar(distance).add(target);
    camera.lookAt(target);
    const studioPose=params.has('take')?(t>=49.11?journey(t):timeline(t).whale):null;
    const second=params.has('other')?accompanying(t,get('other')):null;
    skeleton.solve(posture(t,second??studioPose??{
      drive:get('drive',.92),turn:get('turn'),spread:get('spread'),
      curl:get('curl'),bank:get('bank'),air:get('air'),head:get('head'),
      sweep:get('sweep'),fold:get('fold'),reach:get('reach')
    }));
    r.render(obj,camera);
    document.querySelector('output').textContent='鲸  /  '+t.toFixed(2)+' s    ·    '+az.toFixed(1)+'°  '+alt.toFixed(1)+'°    ·    '+r.info.render.triangles.toLocaleString()+' △    ·    '+['灰模','剪影','条纹','关节','网格'][mode];
  }
  function tick(now){
    if(!rate)return;
    t+=Math.min(.12,(now-last)/1e3)*rate;
    last=now;draw(now);
    requestAnimationFrame(tick);
  }
  addEventListener('keydown',e=>{
    switch(e.code){
      case 'Space':rate=rate?0:e.shiftKey?.5:1;last=performance.now();if(rate)requestAnimationFrame(tick);break;
      case 'ArrowRight':t+=e.shiftKey?.5:1/30;break;
      case 'ArrowLeft':t-=e.shiftKey?.5:1/30;break;
      case 'KeyM':mode=(mode+1)%5;break;
      case 'Digit1':az=0;alt=0;break;
      case 'Digit2':az=42;alt=-20;break;
      case 'Digit3':az=-137;alt=25;break;
      case 'Digit4':az=0;alt=89.9;break;
      case 'Digit5':az=0;alt=-89.9;break;
      case 'Digit6':az=90;alt=0;break;
    }
    draw();
  });
  canvas.onpointerdown=e=>canvas.setPointerCapture(e.pointerId);
  canvas.onpointermove=e=>{
    if(e.buttons&1){az-=e.movementX*.23;alt=clamp(alt+e.movementY*.23,-89.95,89.95);draw();}
  };
  addEventListener('wheel',e=>{distance=clamp(distance*Math.exp(e.deltaY*.00075),.2,90);draw()});
  addEventListener('resize',()=>draw());
  draw();
  document.body.dataset.ready='true';
}
