// From the project root, after npm ci in studio:
// node --import ./studio/tools/geometry-hook.mjs art/cover.mjs
import {writeFileSync} from 'node:fs';
import {frontispiece} from '../studio/src/shots/cover.js';
import {prng} from '../studio/src/core/motion.js';
import {paths} from '../studio/src/titles/letterforms.js';
import {Skeleton, posture, pointJoint} from '../studio/src/creatures/skeleton.js';
import {hidePoint, bodyEnd, mantle, blade, mouth, eyeU, eyeV, part} from '../studio/src/creatures/anatomy.js';
import {gate} from '../studio/tools/migration.mjs';

const f = frontispiece(0), w = f.whale, rig = new Skeleton();
rig.solve(posture(f.clock, w));
const random = prng(1048);
const sample = (n, fn) => Array.from({length:n+1}, (_, i) => fn(i/n, i));
const body = (u, v) => hidePoint(u*bodyEnd, v);
function project(surface, side=1) {
  const kind = surface===body ? part.hide : surface===mantle ? part.wing : part.tail;
  return (u,v) => {
    const p = surface(u,v,side);
    const world = rig.skinPoint(p,pointJoint(p,kind,u,side)).applyQuaternion(w.rotation).add(w.position);
    const [x,y] = gate(f,world);
    // Rotate the poster a little to leave room for the falling bead.
    return [2.32*x-.085*y,y+.085*2.32*x];
  };
}
const parts = [project(mantle,-1), project(blade,-1), project(blade), project(body), project(mantle)];
const points = parts.flatMap(fn => sample(80,u=>sample(32,v=>fn(u,v))).flat());
function bounds(axis) {
  const values=points.map(p=>p[axis]);
  const a=Math.min(...values), b=Math.max(...values);
  return [(a+b)*.5, b-a];
}
const [mx,spanX]=bounds(0), [my,spanY]=bounds(1);
const scale=Math.min(834/spanX,389/spanY);
const fit = fn => (u,v) => {
  const [x,y] = fn(u,v);
  return [963+(x-mx)*scale,237+(y-my)*scale];
};
const [far,fluke0,fluke1,skin,fin]=parts.map(fit);
const xy = p => p.map(x=>x.toFixed(1)).join(' ');
const art = [`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1440 480" width="1440" height="480" role="img" aria-labelledby="name">
<title id="name">潮生 · TIDEBORN</title>
<defs>
  <linearGradient id="sea" x2="0.25" y2="1"><stop stop-color="#063449"/><stop offset=".6" stop-color="#04182c"/><stop offset="1" stop-color="#020c1b"/></linearGradient>
  <radialGradient id="water"><stop stop-color="#14768b"/><stop offset="1" stop-color="#096076" stop-opacity="0"/></radialGradient>
  <radialGradient id="light"><stop stop-color="#fffbd9"/><stop offset=".06" stop-color="#ffcd7e" stop-opacity=".85"/><stop offset=".22" stop-color="#ffba67" stop-opacity=".3"/><stop offset="1" stop-color="#ffb659" stop-opacity="0"/></radialGradient>
  <linearGradient id="line" x2="1" y2="-.1"><stop stop-color="#619eb3"/><stop offset=".48" stop-color="#96ede2"/><stop offset=".91" stop-color="#fff4c5"/><stop offset="1" stop-color="#ffc676"/></linearGradient>
  <linearGradient id="pearl" x2=".2" y2="1"><stop stop-color="#fffce1"/><stop offset="1" stop-color="#e5bb80"/></linearGradient>
</defs>
<path fill="url(#sea)" d="M0 0H1440V480H0Z"/>
<ellipse cx="1040" cy="52" rx="730" ry="531" opacity=".86" fill="url(#water)"/>`];
const put = str => art.push(str);
function line(points,stroke,opacity=1,width=1) {
  put(`<path d="M${points.map(xy).join('L')}" fill="none" stroke="${stroke}" stroke-width="${width}" stroke-opacity="${opacity.toFixed(2)}" stroke-linecap="round" stroke-linejoin="round"/>`);
}
function star([x,y],r,fill='#ffe4a3',opacity=1) {
  put(`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(1)}" fill="${fill}" opacity="${opacity.toFixed(2)}"/>`);
}
for(let i=0;i<430;i++) {
  const x=random(0,1440),y=random(0,480);
  if(x<477 && y>85 && y<390) continue;
  star([x,y],random(.3,1.6),random()<.22?'#ffd38e':'#97e5ee',random(.11,.68));
}
for(const r of [156,162,219,382]) {
  put(`<circle cx="1074" cy="203" r="${r}" fill="none" stroke="#9cd5d0" stroke-opacity=".18" stroke-width=".85"/>`);
}
for(let j=0;j<13;j++) line(sample(60,t=>[
  t*1440,431+j*7+28*Math.sin(7*t-2+j*.06)+10*Math.cos(15*t+j*.04)
]),'#54aebf',.16,.85);

// Longitudinal curves follow the actual deformed surfaces of the animal.
function trace(fn, count, uSteps, lo, hi, strength) {
  for(let j=0;j<=count;j++) {
    const v=lo+(hi-lo)*j/count;
    const row=sample(uSteps,u=>fn(u,v));
    const edge=j===0 || j===count;
    line(row,'url(#line)',strength*(edge ? .87 : random(.25,.62)),edge ? 1.7 : .92);
    for(let k=0;k<5;k++) star(random.pick(row),random(.55,1.72),'#caf8e7',strength*random(.25,.95));
  }
}
trace(far,10,47,.0,.5,.49);
trace(fluke0,11,42,0,.5,.76);
trace(fluke1,11,42,0,.5,.93);
trace(skin,29,92,.01,.52,1);
trace(fin,13,51,.0,.5,1);

line(sample(64,t=>skin(t*.282/bodyEnd,mouth(t*.282))),'#ffd89b',.99,1.86);
const eye=skin(eyeU/bodyEnd,eyeV);
star(eye,20,'url(#light)');
star(eye,4,'#052435');
star(eye,2.5);
const route=sample(63,t=>skin(.09+.87*t,.172+.07*Math.cos(t*9)+.025*Math.sin(t*21)));
line(route,'#ffd691',.89,1.12);
for(const [j,p] of route.entries()){
  if(j%7===0) star(p,18,'url(#light)',.86);
  star(p,j%7===0?2.58:random(.62,1.43));
}
const [x0,y0]=skin(0,.25);
const bead=[x0-86,y0-28];
star(bead,82,'url(#light)');
star(bead,5.5,'#ffffdf');
line([[bead[0],0],[bead[0],bead[1]-11]],'#ffdb94',.55);
put(`<g transform="translate(96 138) scale(.157)" fill="url(#pearl)">${paths()}</g>`);
put('</svg>');
const svg=art.join('\n')+'\n';
if(/NaN|Infinity/.test(svg)) throw Error('Non-finite projection');
writeFileSync(new URL('./cover.svg',import.meta.url),svg);
rig.dispose();
