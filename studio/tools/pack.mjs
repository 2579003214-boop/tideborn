// Package the editable film without local dependencies, work prints,
// audition tracks, private Sound continuation data or simulation scratch.
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {readFile,readdir,writeFile,rename,stat} from 'node:fs/promises';
import {zipSync,unzipSync} from 'fflate';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';

const root=fileURLToPath(new URL('../',import.meta.url));
const archive=path.resolve(root,'../潮生-工程.zip');
const entries=new Map();
const include=async name=>entries.set('studio/'+name,await readFile(path.join(root,name)));
async function walk(dir,allowed){
  for(const e of await readdir(path.join(root,dir),{withFileTypes:true})){
    const relative=dir+'/'+e.name;
    if(e.isDirectory()&&!e.name.startsWith('.')&&e.name!=='__pycache__')await walk(relative,allowed);
    if(e.isFile()&&allowed.test(e.name))await include(relative);
  }
}
for(const name of ['README.md','.gitignore','package.json','package-lock.json',
  'research/film.md','research/making.md','qa/production.md','qa/check.html'])await include(name);
await walk('qa/measurements',/\.csv$/);
await walk('src',/\.(?:js|bin|glsl|css|html)$/);
await walk('tools',/\.mjs$/);
await walk('tests',/\.test\.mjs$/);
await walk('sim',/\.(?:hpp|cpp|py|mjs|csv)$/);
for(const file of ['analysis','cues','stage','master'])await include('audio/'+file+'.py');
const names=[...entries.keys()].sort();
const sha=a=>createHash('sha256').update(a).digest('hex');
const files={};
for(const name of names){
  assert.match(name,/^studio\/[a-zA-Z0-9_.\-/]+$/);
  assert.doesNotMatch(name,/\.\.\/|\/node_modules\/|\/work\/|\/originals\/|\/tmp\/|\.dat$|\.wav$|\.log$/);
  files[name]=[entries.get(name),{level:name.endsWith('.bin')?0:8}];
}
assert.equal(names.filter(s=>s.endsWith('.bin')).length,20);
const sum=names.map(k=>sha(entries.get(k))+'  '+k.slice(7)+'\n').join('');
files['studio/SHA256SUMS.txt']=new TextEncoder().encode(sum);
// Stable ZIP timestamps make successive packages of the same sources match.
const zipped=zipSync(files,{mtime:new Date(2026,11,30,0,0,0)});
const target=archive+'.part';
await writeFile(target,zipped);
const back=unzipSync(await readFile(target));
assert.equal(Object.keys(back).length,names.length+1);
for(const k of names)assert.ok(entries.get(k).equals(back[k]),k);
await rename(target,archive);
console.log(path.basename(archive),'·',names.length,'sources and resources checked  ·',
  ((await stat(archive)).size/1048576).toFixed(2),'MiB');
console.log('SHA256 '+sha(zipped));
