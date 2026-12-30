import {V,X,Y,Z,PI,TAU,cos,sin,cubic,mix,clamp,ease,bump,gauss,DEG} from '../core/motion.js';
import {frame,DURATION} from '../core/frame.js';
import {eyeShot} from './awakening.js';
import {atlasShot} from './song.js';
import {nightShot} from './dawn.js';
import {homeward} from './homeward.js';
import {droplet,DROP,POOL} from './dewdrop.js';
import {impact,DIVE} from './impact.js';
import {plunge,GARDEN} from './plunge.js';
import {garden,CURRENT} from './garden.js';
import {silver,BASIN} from './current.js';
import {ravine,IRIS} from './echo.js';
import {OPEN,SWEEP,SKIM,WELL,CEILING} from './currentRider.js';
import {column,rush,STILL} from './column.js';
import {breach,SUNWARD,RETURN,SHORE} from './breach.js';
import {sunward} from './sunward.js';
import {restoration} from './release.js';
import {skimming} from './companionship.js';
import {firstStroke,across} from './passage.js';

export function timeline(t,opts={}){
  const f=frame(t);
  if(t<6.54)return nightShot(f,t,+(opts.dawn||0));
  if(t<POOL)return droplet(f,t-DROP);
  if(t<DIVE){
    impact(f,t-POOL);
    // As the lens enters the capillary column it can already see the
    // entrained air below. Both sides of the interface use the same time.
    if(t>DIVE-.173){
      const below=f.ingress=plunge(frame(t),t-DIVE);
      const crossed=cubic(DIVE-.072,DIVE-.004,t);
      for(const k of ['bloom','threshold','vignette','exposure','fringe','distort','contrast','grain','saturation','diffuse','streak'])
        f[k]=mix(f[k],below[k],crossed);
      f.optical.lerp(below.optical,crossed);
      f.crown.entry=(t-DIVE+.173)/.173;
    }
    return f;
  }
  if(t<GARDEN)return plunge(f,t-DIVE);
  if(t<CURRENT)return garden(f,t-GARDEN);
  if(t<BASIN)return silver(f,t-CURRENT);
  if(t<IRIS)return ravine(f,t-BASIN);
  if(t>=99.12)return opts.dawn===undefined?homeward(f):nightShot(f,t-99.12,+opts.dawn);
  if(t<44.36)return eyeShot(f,t-IRIS);
  if(t<OPEN)return atlasShot(f,t-44.36);
  if(t<SWEEP)return firstStroke(f);
  if(t<SKIM)return across(f);
  if(t<WELL)return skimming(f);
  if(t<CEILING)return column(f);
  if(t<STILL)return rush(f);
  if(t<SUNWARD)return breach(f);
  if(t<RETURN)return sunward(f);
  return restoration(f);
}
