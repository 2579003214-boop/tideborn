import {Stage,fullscreen,uniform} from './gpu.js';
import {V4} from './motion.js';
import {Pipeline} from '../fx/pipeline.js';
import {Shutter} from '../fx/shutter.js';
import {Inscription} from '../titles/ink.js';
import {FocusNet} from '../sea/caustics.js';
import {ShadowField} from './shadows.js';
import {Whale} from '../creatures/whale.js';
import {Remembrance} from '../creatures/memory.js';
import {Companions} from '../creatures/companions.js';
import {Terns} from '../creatures/tern.js';
import {Herald} from '../creatures/coastbird/herald.js';
import {flyFree} from '../creatures/ascension.js';
import {CoatOfLight} from '../creatures/phoenix.js';
import {Silt} from '../sea/silt.js';
import {Seed} from '../light/seed.js';
import {Transmission} from './transmission.js';
import {Bubbles} from '../sea/bubbles.js';
import {Wake} from '../sea/wake.js';
import {Medusae} from '../creatures/medusae.js';
import {Shoal} from '../creatures/shoal.js';
import {Atmosphere,domeDomain} from '../sky/atmosphere.js';
import {Ocean} from '../sea/ocean.js';
import {Spindrift} from '../sea/spindrift.js';
import {Coast} from '../land/coast.js';
import {Reef} from '../land/reef.js';
import {PoolLight} from '../sea/probe.js';
import {Beads} from '../sea/dew.js';
import {Chalice} from '../sea/crown.js';
import {FeatherWater} from '../sea/comb.js';
import {Reflections,reflects} from './reflections.js';
import oceanFS from '../sea/undersea.glsl';
import wave from '../sea/wave.glsl';
import windowFS from '../sea/window.glsl';

export class Film {
  constructor(canvas,options={}){
    this.stage=new Stage(canvas,options);
    const s=this.stage;
    this.caustic=new FocusNet(s);
    this.shadow=new ShadowField(s);
    this.sky=new Atmosphere(s);
    this.coast=new Coast(s,this.sky,this.shadow);
    this.reef=new Reef(s,this.shadow);
    this.mirror=new Reflections(s);
    this.ocean=new Ocean(s,this.sky,this.coast,this.mirror);
    this.spindrift=new Spindrift(s,this.sky,this.ocean);
    this.undersea=fullscreen('pelagic',oceanFS,s.u);
    this.windowLight=uniform(V4());
    this.tide=uniform(V4());
    this.window=fullscreen('Under the tide',domeDomain+wave+windowFS,{...this.ocean.u,uWindow:this.windowLight,
      tCelestial:uniform(this.sky.celestial.texture),uDatum:this.tide});
    s.scene.add(this.undersea,this.window);
    this.probe=new PoolLight(s,this.sky,this.coast,this.ocean);
    this.beads=new Beads(s,this.probe);
    reflects(this.beads.beads);
    this.chalice=new Chalice(s,this.beads);
    this.featherWater=new FeatherWater(s,this.ocean,this.beads);
    this.whale=new Whale(s,this.shadow,options.detail??.88,this.sky);
    this.memory=new Remembrance(s,this.whale,this.beads);
    this.companions=new Companions(s);
    // Thin additive chart lines carry no coverage in the water reflection.
    reflects(this.whale.body);
    this.terns=new Terns(s);
    this.herald=new Herald(s,this.shadow);
    this.coat=new CoatOfLight(s,this.whale);
    this.silt=new Silt(s);
    this.seed=new Seed(s);
    this.glass=new Transmission(s);
    this.bubbles=new Bubbles(s,this.glass);
    this.wake=new Wake(s);
    this.medusae=new Medusae(s,this.glass);
    this.shoal=new Shoal(s);
    this.shutter=new Shutter(s,this.shoal,this.terns);
    this.post=new Pipeline(s,this.shutter);
    this.chalice.u.tSounding.value=this.post.full.texture;
    this.chalice.u.tSoundingBlur.value=this.post.defocus.texture;
    this.inscription=new Inscription(s);
    this.resize(options.width??1280,options.quality??1);
  }
  resize(width,q,aspect){
    this.stage.resize(width,q,aspect);
    this.post.resize();
    this.sky.resize();
    this.mirror.resize();
    this.probe.resize();
    this.glass.resize();
    this.spindrift.resize();
  }
  frame(f){
    this.stage.renderer.info.reset();
    // The underwater incident field is live and local to this frame.
    // Once the surface has sampled it, both lens targets can be reused.
    if(f.ingress)this.expose(f.ingress,true);
    return this.expose(f,false);
  }
  expose(f,incident){
    const s=this.stage;
    this.window.visible=!!f.window;
    this.undersea.visible=!!f.under&&!f.window;
    if(f.window){
      const w=f.window;
      this.windowLight.value.copy(w.light);
      this.tide.value.set(w.datum?.x??0,w.datum?.z??0,w.exterior?(w.radiance??1):0,w.gold??0);
    }
    this.whale.update(f);
    this.companions.update(f);
    if(f.track)f.track(f,this);
    s.set(f);
    this.silt.update(f);
    this.terns.update(f,flyFree);
    this.herald.update(f);
    this.coat.update(f);
    this.seed.update(f);
    this.wake.update(f);
    this.bubbles.update(f,this.wake);
    this.medusae.update(f);
    this.shoal.update(f);
    this.shutter.prepare(f);
    this.sky.update(f);
    this.coast.update(f);
    this.reef.update(f);
    this.ocean.update(f);
    this.featherWater.update(f);
    this.caustic.update(f);
    this.shadow.update(f);
    this.spindrift.cast(f);
    this.probe.update(f);
    this.beads.update(f,this.herald);
    this.memory.update(f);
    this.chalice.update(f);
    this.mirror.update(f);
    this.inscription.update(f);
    s.draw();
    this.post.run(f,this.spindrift.integrate(),incident);
    return s.renderer.info.render;
  }
}
