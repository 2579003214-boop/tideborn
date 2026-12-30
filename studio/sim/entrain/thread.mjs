import '../../tools/geometry-hook.mjs';
import {writeFileSync} from 'node:fs';
const {fathom}=await import('../../src/shots/plunge.js');
const {DIVE}=await import('../../src/shots/impact.js');
const rows=[];
for(let step=-160;step<=960;step++){
  const s=step/180;
  const {x,y,z,w}=fathom(DIVE+s);
  rows.push([s,x,y,z,w].join(' '));
}
writeFileSync(process.argv[2],rows.join('\n')+'\n');
