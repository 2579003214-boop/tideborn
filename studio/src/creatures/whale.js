import {Group,Mesh,Vector3,Quaternion} from 'three';
import {V,V2,X,Y,Z,rotate,PI,TAU,sin,cos,cubic,mix,clamp} from '../core/motion.js';
import {material,uniforms} from '../core/gpu.js';
import {whaleMesh} from './whaleMesh.js';
import {addEye,flexEye} from './oculus.js';
import {cartography} from './cartography.js';
import {Skeleton,posture,backJoint} from './skeleton.js';
import skinning from './skinning.glsl';
import bodyVS from './whale.vert.glsl';
import bodyFS from './whale.frag.glsl';
import angular from '../sky/domain.glsl';
import hatch from './hatching.glsl';
import after from './undertone.frag.glsl';
const cast=hatch+`
in vec3 vBind;
void main(){
  if(uMoult>-.37 && splitCoat(vBind)<0.)discard;
  color=vec4(0.);
}
`;

export class Whale {
  constructor(stage,shadow,detail=1,sky=null){
    this.stage=stage;
    this.rig=new Skeleton();
    this.group=new Group();
    stage.scene.add(this.group);
    this.group.visible=false;
    this.u={...stage.u,...uniforms({
      uSkeleton:this.rig.texture,uAwake:1,uGold:.5,uIrisOpen:1,uEyelid:1,uPattern:1,uWet:0,
      tUpper:sky?.celestial.texture??null,uBearing:sky?.u.uBearing.value??V2(0,-1),
      uShatter:0,uMoult:-10,uUnspool:1,uSilk:1,uFever:0,uFlame:0,uBreath:0,uBlink:0,uChart:1,uFront:1
    })};
    const vertex=skinning+'\n'+bodyVS;
    this.body=new Mesh(whaleMesh(detail),material('tideborn • nacre',vertex,angular+hatch+bodyFS,this.u));
    this.body.frustumCulled=false;
    this.body.name='Humpback';
    this.group.add(this.body);
    this.undertone=new Mesh(this.body.geometry,material('Woven light',vertex,hatch+after,this.u,{
      transparent:true,depthWrite:false
    }));
    this.undertone.frustumCulled=false;
    this.undertone.renderOrder=11;
    this.undertone.visible=false;
    this.group.add(this.undertone);
    addEye(this);
    cartography(this);
    if(shadow)shadow.register(this.body,vertex,{},cast);
  }
  update(f,w=f.whale){
    const g=this.group;
    g.visible=!!w && (w.moult??-10)<4.28;
    if(!w)return;
    const u=this.u;
    u.uAwake.value=w.awake??1;
    u.uFront.value=w.front??w.awake??1;
    u.uChart.value=w.chart??w.pattern??1;
    this.chart.strokes.visible=u.uChart.value>.001 && (w.shatter??0)<.94 && u.uFront.value>-.024;
    this.chart.sparks.visible=this.chart.strokes.visible && (w.fever??0)>.001 && u.uFront.value<.96;
    u.uGold.value=w.gold??.56;
    u.uIrisOpen.value=w.open??1;
    u.uEyelid.value=w.lid??1;
    u.uPattern.value=w.pattern??1;
    u.uWet.value=w.wet??0;
    u.uShatter.value=w.shatter??0;
    u.uMoult.value=w.moult??-10;
    u.uUnspool.value=w.unspool??1;
    u.uSilk.value=(w.silk??1)*u.uUnspool.value;
    this.undertone.visible=u.uSilk.value>0&&u.uMoult.value>.821&&u.uMoult.value<3.889;
    u.uFever.value=w.fever??0;
    u.uFlame.value=w.flame??0;
    u.uBreath.value=w.breath??(.42*sin(f.clock*.73-.8));
    u.uBlink.value=w.blink??0;
    flexEye(this,w);
    this.rig.solve(posture(f.clock,w));
    g.position.copy(w.position||V());
    g.scale.setScalar(w.scale??1);
    if(w.rotation)g.quaternion.copy(w.rotation);
    else g.quaternion.copy(rotate(Y,w.yaw??0)).multiply(rotate(Z,w.pitch??0)).multiply(rotate(X,w.roll??0));
    g.updateMatrixWorld(true);
  }
  point(p,j,out=V()){
    return this.rig.skinPoint(p,j,out).applyMatrix4(this.group.matrixWorld);
  }
  normal(p,j,out=V()){
    return this.rig.normal(p,j,out).transformDirection(this.group.matrixWorld);
  }
}
