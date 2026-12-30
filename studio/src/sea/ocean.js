import {Mesh,DoubleSide} from 'three';
import {V,V2,V4,PI,DEG,mix,clamp,cubic} from '../core/motion.js';
import {material,uniforms} from '../core/gpu.js';
import {grid} from '../core/geometry.js';
import {WaveTransform} from './fft.js';
import {skyLibrary} from '../sky/atmosphere.js';
import waveGL from './wave.glsl';
import {FloodField} from './flood.js';
import {ResidualWaves} from './echo.js';
import riseGL from './flood.glsl';
import brine from './brine.glsl';
import ringGL from './afterwater.glsl';
import oceanVS from './ocean.vert.glsl';
import oceanFS from './ocean.frag.glsl';

const oceanLibrary=skyLibrary+waveGL+ringGL+brine+'\n';

export class Ocean {
  constructor(stage,sky,coast,mirror) {
    this.stage=stage;
    const rise=this.flood=new FloodField();
    const residual=this.residual=new ResidualWaves();
    const spectrum=this.spectrum=new WaveTransform(stage);
    const u=this.u={...sky.u,...spectrum.u,...coast.shore,...mirror.u,...uniforms({
      uHeading:V2(),uDomain:V4(),uSurge:V4(),uSea:V4(),uPool:V4(),uShelter:V4(),uBrine:V(),uBreakBand:V4(),
      uLip:V(),uRipples:V4(),uRing:V4(),uFlood:V4(),uBasin:rise.bounds,tFlood:rise.texture,uSeam:V4(),uPurl:V2(),
      uCalm:V4(),uLapse:V4(),uReprise:V4(),tRefrain:residual.texture
    })};
    this.high=grid(466,248);
    this.low=grid(288,154);
    this.breakwater=grid(642,396);
    this.mesh=new Mesh(this.high,material('Gravity and capillary waves',waveGL+riseGL+oceanVS,
      oceanLibrary+oceanFS,u,{side:DoubleSide}));
    this.mesh.frustumCulled=false;
    this.mesh.visible=false;
    this.mesh.renderOrder=-136;
    stage.scene.add(this.mesh);
  }
  update(f){
    const s=f.sea;
    const mesh=this.mesh,u=this.u;
    this.flood.set(f,u.uFlood.value);
    this.residual.set(f,u);
    mesh.visible=!!s;
    if(!s){
      if(f.window){
        this.spectrum.update(f);
        u.uSurge.value.set(f.window.large??.081,1,0,0);
        u.uRing.value.copy(f.window.ring??V4(0,0,-1,0));
      }
      return;
    }
    this.spectrum.update(f);
    const q=this.stage.quality;
    mesh.geometry=q<.69?this.low:this.high;
    const heading=u.uHeading.value.set(f.at.x-f.eye.x,f.at.z-f.eye.z);
    if(heading.lengthSq()<1.e-5)heading.set(0,-1);
    heading.normalize();
    const r=s.radius??1716;
    const z=s.center??.87;
    const pitch=Math.atan2(Math.abs(f.at.y-f.eye.y),Math.hypot(f.at.x-f.eye.x,f.at.z-f.eye.z));
    const angle=s.angle??mix(1.14,PI,cubic(.381,1.21,pitch));
    const projection=q<.69?.0094:.0057;
    u.uDomain.value.set(z,Math.log(1+r/z),angle,projection);
    u.uBreakBand.value.set(0,0,0,0);
    if(f.breach&&f.breach.time<3.76){
      const a=Math.max(3.,Math.hypot(f.eye.x-1.782,f.eye.z)-7.45);
      const b=a+17.72;
      u.uBreakBand.value.set(a,b,Math.log(1+a/z),Math.log((r+z)/(b+z)));
      mesh.geometry=q<.62?this.low:q<.87?this.high:this.breakwater;
    }
    u.uSurge.value.set(s.large??.21,s.height??1,s.cutout??0,s.shelter?.weight??0);
    if(s.shelter)u.uShelter.value.copy(s.shelter.pool);
    u.uSea.value.set(s.reflection??1,s.foam??1,s.rough??.043,s.fog??1);
    u.uBrine.value.copy(s.deep);
    u.uLip.value.copy(s.crest);
    u.uRing.value.copy(s.ring??V4(0,0,-1,0));
    if(s.pool)u.uPool.value.copy(s.pool);
    else u.uPool.value.set(0,0,0,0);
  }
}
