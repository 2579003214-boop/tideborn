import {
  Data3DTexture,RGBAFormat,RedFormat,RepeatWrapping,ClampToEdgeWrapping,LinearFilter,LinearMipmapLinearFilter,NearestFilter
} from 'three';
import {gunzipSync} from 'fflate';
import {V,V2,V4,mix,clamp} from '../core/motion.js';
import {uniforms,createTarget,rememberTarget,Pass,fullscreen} from '../core/gpu.js';
import {volumeTexture} from '../core/textures.js';
import water from '../assets/waterContent.bin';
import vacancy from '../assets/vacancy.bin';
import drift from '../assets/drift.bin';
import skySpace from './domain.glsl';
import skyLight from './firmament.glsl';
import cloudFS from './weather.glsl';
import resolveFS from './filter.glsl';
import canopy from './canopy.glsl';
export const skyLibrary=skySpace+'\n'+skyLight+'\n';
export const domeDomain=skySpace+'\n';
const panoramaFS=skyLibrary+`
void main(){
  vec3 D=skyRay(vUv);
  color=vec4(sky(vec3(D.x,abs(D.y),D.z),.042),1.);
}
`;

function clearanceField(){
  const data=gunzipSync(vacancy);
  if(data.byteLength!==128*128*48)throw Error('云层间距数据不完整');
  const t=new Data3DTexture(data,128,128,48);
  t.format=RedFormat;t.minFilter=t.magFilter=NearestFilter;
  t.wrapS=t.wrapT=RepeatWrapping;t.wrapR=ClampToEdgeWrapping;
  t.unpackAlignment=1;t.needsUpdate=true;
  return t;
}
function weatherField(){
  const raw=gunzipSync(water),h=new Uint32Array(raw.buffer,raw.byteOffset,4);
  const [tag,w,d,z]=h;
  if(tag!==0x444c4354 || raw.length!==32+w*d*z)throw Error('云层数据不完整');
  const texture=new Data3DTexture(raw.subarray(32),w,d,z);
  texture.format=RedFormat;
  texture.minFilter=LinearMipmapLinearFilter;texture.magFilter=LinearFilter;
  texture.wrapS=texture.wrapT=RepeatWrapping;
  texture.wrapR=ClampToEdgeWrapping;
  texture.unpackAlignment=1;
  texture.generateMipmaps=true;
  texture.needsUpdate=true;
  return texture;
}
export class Atmosphere{
  constructor(stage){
    this.stage=stage;
    stage.u.uCloudNoise.value=volumeTexture(drift,64,RGBAFormat);
    this.panorama=createTarget(2,2,stage.hdr,false,false,{
      wrapS:RepeatWrapping,wrapT:ClampToEdgeWrapping,generateMipmaps:true,
      minFilter:LinearMipmapLinearFilter,magFilter:LinearFilter
    });
    this.light=createTarget(2,2,stage.hdr,false,false,{wrapS:RepeatWrapping});
    this.incident=rememberTarget(this.panorama.clone());
    this.diffuse=rememberTarget(this.light.clone());
    this.cloudPatch=createTarget(2,2,stage.hdr);
    this.celestial=createTarget(2,2,stage.hdr,false,false,{
      wrapS:RepeatWrapping,wrapT:ClampToEdgeWrapping,generateMipmaps:true,
      minFilter:LinearMipmapLinearFilter,magFilter:LinearFilter
    });
    this.uniforms=uniforms({
      uCloud:V4(),uWind:V4(),uCirrus:V4(),uLuminous:V4(),uEclipse:V4(),uCloudScale:V4(),
      uDiamond:V4(),
      uSolar:V(),uCloudKey:V(),uCloudBase:V(),uCloudTop:V(),uAureole:V(),uHazeSky:V(),
      uBearing:V2(),uWaterContent:weatherField(),uWeatherGrid:V4(),
      tWeather:this.panorama.texture
    });
    this.u={...stage.u,...this.uniforms};
    this.dome=fullscreen('Early light',skyLibrary+canopy,{...this.u,...uniforms({
      tTelephoto:this.cloudPatch.texture,uTelephoto:0
    })});
    this.dome.visible=false;
    stage.scene.add(this.dome);
    // Refraction changes apparent altitude. Keep the water's illumination
    // direction independent from the true sun used to illuminate the sky.
    const exterior=this.exterior={...this.u,...uniforms({
      uEye:V(),uSun:V(),uHorizon:V(),uDepthColor:V(),uVeil:V(),uDawn:0,uSunSize:.08,uClock:0,
      uTelephoto:0
    })};
    this.atlas=new Pass('Sunlit cloud field',skySpace+cloudFS,{...exterior,...uniforms({tClearance:clearanceField()})});
    this.overhead=new Pass('Celestial hemisphere',panoramaFS,exterior);
    this.filter=new Pass('Angular footprint',resolveFS,{...stage.u,...uniforms({
      tCloudLight:this.light.texture
    }),uWeatherGrid:this.u.uWeatherGrid});
  }
  resize(){
    const {size,quality}=this.stage;
    const w=Math.round(clamp(size.x*(quality<.6?.61:quality<1.04?.79:.99),464,1840)/16)*16;
    const h=Math.round(w*.494/2)*2;
    this.panorama.setSize(w,h);
    this.light.setSize(w,h);
    const m=Math.min(w,Math.round(Math.max(432,w*(quality<1.09?.618:.739))/16)*16);
    const n=Math.round(m*.494/2)*2;
    this.incident.setSize(m,n);
    this.diffuse.setSize(m,n);
    this.celestial.setSize(Math.min(1056,w),Math.min(528,h));
    const zoom=Math.min(1832,Math.round(size.x*(quality<.81?.469:quality<1.01?.651:.846)));
    this.cloudPatch.setSize(zoom,Math.ceil(zoom*size.y/size.x));
    this.u.uWeatherGrid.value.set(w,h,1/w,1/h);
  }
  update(f){
    const a=f.air;
    this.dome.visible=!!a && (f.under<.99);
    if(!a)return;
    const u=this.u;
    u.uCloud.value.copy(a.cloud);
    u.uWind.value.copy(a.wind);
    u.uCirrus.value.copy(a.cirrus);
    u.uLuminous.value.copy(a.luminous);
    if(a.diamond)u.uDiamond.value.copy(a.diamond);
    else u.uDiamond.value.set(0,1,0,0);
    u.uEclipse.value.copy(a.eclipse);
    u.uSolar.value.copy(a.solar);
    u.uCloudKey.value.copy(a.key);
    u.uCloudBase.value.copy(a.base);
    u.uCloudTop.value.copy(a.top);
    u.uAureole.value.copy(a.aureole);
    u.uHazeSky.value.copy(a.horizon);
    u.uCloudScale.value.copy(a.scale);
    const sky=this.exterior,ext=f.window?.exterior??f;
    sky.uEye.value.copy(f.eye);
    if(f.window?.datum)sky.uEye.value.sub(f.window.datum);
    sky.uSun.value.copy(ext.sun).normalize();
    sky.uHorizon.value.copy(ext.horizon);
    sky.uDepthColor.value.copy(ext.deep);
    sky.uVeil.value.copy(ext.veil);
    sky.uDawn.value=ext.dawn;
    sky.uSunSize.value=ext.sunSize;
    sky.uClock.value=ext.clock;
    const center=u.uBearing.value.set(f.at.x-f.eye.x,f.at.z-f.eye.z);
    if(a.bearing!=null)center.set(Math.sin(a.bearing),-Math.cos(a.bearing));
    if(center.lengthSq()<1e-6)center.set(0,-1);
    center.normalize();
    const focus=!!a.focus&&this.dome.visible&&this.stage.quality>.612;
    // A second very high resolution 360° pass buys no extra direct
    // detail when a telephoto patch already covers the camera. Keep an
    // independent, filtered hemisphere for rough reflections and probes.
    const indirect=a.indirect??(focus||!!f.probe);
    const light=indirect?this.diffuse:this.light;
    const hemisphere=indirect?this.incident:this.panorama;
    const w=light.width,h=light.height;
    this.u.uWeatherGrid.value.set(w,h,1/w,1/h);
    this.u.tWeather.value=hemisphere.texture;
    this.filter.u.tCloudLight.value=light.texture;
    this.atlas.run(this.stage.renderer,light);
    this.filter.run(this.stage.renderer,hemisphere);
    this.dome.material.uniforms.uTelephoto.value=+focus;
    if(focus){
      this.exterior.uTelephoto.value=1;
      this.atlas.run(this.stage.renderer,this.cloudPatch);
      this.exterior.uTelephoto.value=0;
    }
    if(f.window?.exterior||f.breach||(!f.under&&f.whale?.wet>.001))this.overhead.run(this.stage.renderer,this.celestial);
  }
}
