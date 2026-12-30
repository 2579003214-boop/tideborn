import {Group,Mesh,DoubleSide} from 'three';
import {V,V4,PI,TAU,clamp,cubic,cos,sin,fBm,noise2,mix,gauss,prng} from '../core/motion.js';
import {grid,attribute,join} from '../core/geometry.js';
import {material,uniforms} from '../core/gpu.js';
import {reflects} from '../core/reflections.js';
import {rocks} from './geology.js';
import {soundings} from './soundings.js';
import domain from '../sky/domain.glsl';
import coastVS from './coast.vert.glsl';
import coastFS from './coast.frag.glsl';

// type, x, z, scale in metres per hundred survey units, yaw,
// width, depth, sea level, mesh level, lateral reflection
export const CAPES=[
  ['sickle',-38.5,-118.4,38.4,.379,.903,1.027,-.54,0],
  ['blade',-45.9,-103,15.5,-.497,1.104,.937,-.347,0],
  ['fin',-64.5,-122.5,28.1,-.361,.97,1.22,-2.61,0,-1],
  ['shoulder',-23.1,-104.7,8.1,-.415,1.17,.77,-.46,1],
  ['shoulder',-19.1,-28.1,8.1,.53,1.367,.9,-1.7,0],
  ['blade',-21.87,-31.4,7.72,-.46,1.49,1.12,-1.16,1],
  ['shoulder',-11.3,-30.5,4.18,1.649,.92,1.49,-.715,1],
  ['rift',85.5,-155.4,41.4,.314,.934,1.24,-.78,0],
  ['blade',99.64,-153.6,25.61,.342,.93,1.36,-1.61,0,-1],
  ['fin',73.72,-168.64,22.4,.712,1.1,1.46,-.667,0,-1],
  ['shoulder',70.66,-145.9,12.09,.683,2.153,1.02,-1.347,1],
  ['blade',61.17,-154.1,13.53,.422,1.54,1.457,-.421,1],
  ['fin',47.8,-44.94,13.2,.711,1.3,1.16,-1.14,0],
  ['shoulder',38.17,-51.78,8.9,-.216,2.271,1.29,-1.59,0],
  ['shoulder',29.62,-46.79,4.3,.814,1.617,1.49,-.76,1],
  ['blade',31.12,-47.47,4.59,.719,1.203,.617,-1.14,1],
  ['shoulder',-4.2,-41.7,2.74,.39,1.698,.83,-.665,1],
  ['vault',143.7,-390.15,44.4,-.174,1.21,.78,-.8,1],
  ['blade',113.1,-362.73,19.98,.073,1.048,1.53,-1.5,1],
  ['rift',193.19,-388.3,66.86,-.262,1.26,1.02,-3.27,1,-1],
  ['fin',-155.6,-324.5,57.77,.387,1.08,.72,-.33,1],
  ['blade',-69.7,-330.6,29.06,-.616,1.34,1.39,-.56,1,-1],
  ['rift',-33.6,-337.6,22.34,.593,1.671,1.56,-.35,1],
  ['shoulder',-10.53,-292.47,11.8,1.261,1.16,1.48,-.91,1],
  ['blade',-23.73,-296.1,9.78,.634,1.31,1.5,-.75,1],
  ['fin',-89.14,-490.3,39.79,-.161,1.3,1.2,-2.17,1],
  ['vault',-29.4,-470.6,24.2,-.652,1.29,.87,-1.56,1],
  ['shoulder',286.3,-151.2,92.1,.427,3.17,1.41,-3.98,1],
  ['vault',-203.7,-224.1,61.93,-.741,1.38,.62,-1.62,1],
];
// Recede in overlapping planes around the outer basin. Bearings are world
// azimuths here, so the spires keep their parallax as the camera cranes.
const BANKS=[
  ['shoulder',-.54,314,49.73,.29,2.24,.87,-5.11],
  ['blade',-.34,397,44.25,-.66,1.12,1.17,-1.34],
  ['vault',-.23,463,48.39,-.27,1.79,.86,-2.41],
  ['fin',-.095,387,26.11,.33,1.39,.92,-1.81,-1],
  ['blade',.326,402,21.42,-.67,1.39,.91,-2.31,-1],
  ['shoulder',.411,386,24.17,.013,2.39,1.64,-2.96],
  ['rift',.502,316,47.33,-.04,1.15,.933,-2.86,-1],
  ['blade',.571,336,23.773,.326,1.38,.916,-3.092],
  ['blade',.618,402,11.37,.136,1.272,1.44,-.81],
  ['shoulder',.602,279,12.63,.326,2.29,.966,-2.71],
  ['vault',.658,497,25.217,-.16,1.81,.741,-.76],
  ['fin',.926,347,18.857,-.458,.916,1.277,-1.33],
  ['blade',.97,263,20.147,.198,.971,.816,-1.73],
  ['shoulder',.995,296,19.174,.341,2.814,1.075,-2.713],
  ['sickle',1.079,267,52.824,.061,1.026,.86,-2.117,-1],
  ['blade',1.18,286,23.621,.472,1.674,1.187,-1.141],
  ['fin',1.235,355,37.944,.012,1.37,.936,-1.67],
  ['shoulder',1.34,391,47.313,.359,1.641,1.386,-4.736]
];
function distantRidges(){
  const group=[];
  for(let n=0;n<3;n++){
    const count=n===0?1137:763,levels=9;
    const salt=7940+n*39;
    const a=new Uint8Array(2*(count+1)*(levels+1));
    const g=grid(count,levels,(p,u,v,i,j,k)=>{
      const angle=mix(-1.74,1.88,u);
      const gap=Math.abs(angle-.146);
      const y=v*v;
      const radius=(526+317*n)+125*(1.-y)+41*noise2(angle*4.8,y,salt+8);
      const az=angle+.019*y;
      const noise=fBm(angle*7.612,2.68*n+y,7,salt,.631);
      const jagged=1.-Math.abs(noise2(angle*26.6,-n-y,salt+96)*2.-1.);
      const rim=.39+.68*noise2(az*5.9,1.1*n,salt);
      const peak=clamp((noise-.19)*2.29);
      const art=.13+.87*cubic(.011,.473,gap);
      const sharp=clamp(.21+.36*n+.437*Math.sin(3.66+angle*6.89+n));
      const height=(.091+.029*n)*rim*art*(.711*peak+.287*jagged)*(.42+.577*sharp);
      const h=height*radius*y-2.8;
      const ridge=1.-Math.abs(fBm(az*35,y*4.67,4,salt+2)*2.-1.);
      const d=radius+.57*height*radius*ridge;
      p.set(sin(az)*d,h,-cos(az)*d);
      a[k*2]=Math.round(159+96*ridge);
      a[k*2+1]=Math.round(192+63*noise);
    });
    attribute(g,'aWeathering',a,2,false,true);
    group.push(g);
  }
  return join(group);
}

export class Coast {
  constructor(stage,sky,shadow){
    this.stage=stage;
    const library=rocks();
    this.group=new Group();
    this.inner=new Group();
    this.banks=new Group();
    this.group.add(this.inner,this.banks);
    this.group.name='The strait';
    stage.scene.add(this.group);
    this.group.visible=false;
    this.u={...sky.u,...uniforms({uCoast:V4(),uCoastTint:V()})};
    const shade=material('Basalt • tidal zone',coastVS,domain+coastFS,this.u);
    const tideline=[];
    this.lods=[];
    for(const [type,x,z,h,angle,w,d,y,level,sign=1] of CAPES){
      const mesh=new Mesh(library[type][level],shade);
      if(level===0)this.lods.push([mesh,library[type]]);
      mesh.name=type;
      mesh.rotation.y=angle;
      mesh.position.set(x,y,z);
      mesh.scale.set(sign*w*h/100,h/100,d*h/100);
      mesh.matrixAutoUpdate=false;
      mesh.updateMatrix();
      this.inner.add(mesh);
      if(z>-217){
        tideline.push(mesh);
        shadow.register(mesh,coastVS);
      }
    }
    const ridges=new Mesh(distantRidges(),material('Landfall',coastVS,domain+coastFS,this.u,{side:DoubleSide}));
    for(const [type,bearing,radius,h,yaw,w,d,y,side=1] of BANKS){
      const mesh=new Mesh(library[type][1],shade);
      mesh.name=type;
      mesh.rotation.y=yaw-bearing;
      mesh.position.set(radius*sin(bearing),y,-radius*cos(bearing));
      mesh.scale.set(side*w*h/100,h/100,d*h/100);
      mesh.matrixAutoUpdate=false;
      mesh.updateMatrix();
      this.banks.add(mesh);
    }
    this.group.add(ridges);
    reflects(this.group);
    const shelf=soundings(tideline);
    this.shore=uniforms({uShelf:shelf.domain,tShelf:shelf.texture,uForeshore:0});
  }
  probe(state){
    for(const [o,levels] of this.lods)o.geometry=levels[state?1:0];
  }
  update(f){
    const p=f.coast;
    this.group.visible=!!p;
    this.banks.visible=!!p?.outer;
    this.inner.visible=!p?.outer;
    this.shore.uForeshore.value=p?p.surf??1:0;
    if(!p)return;
    this.u.uCoast.value.set(p.fog??1,p.glow??1,p.sky??1,p.light??1);
    this.u.uCoastTint.value.copy(p.tint??V(1,1,1));
  }
}
