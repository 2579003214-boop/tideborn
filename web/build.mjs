// Build the GitHub Pages edition from the same entry point and binary inputs
// as the self-contained film. Nothing in the offline build depends on this.
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {readFile, writeFile, mkdir, readdir} from 'node:fs/promises';
import {join, basename} from 'node:path';
import {paths} from '../studio/src/titles/letterforms.js';

const root=fileURLToPath(new URL('../',import.meta.url));
const studio=join(root,'studio');
const {build,transform}=createRequire(join(studio,'package.json'))('esbuild');
const output=join(root,'.pages');
const read=path=>readFile(join(root,path),'utf8');
const sha=(data,format='hex')=>createHash('sha256').update(data).digest(format);
const inputs=join(studio,'src/assets');
const files=new Map();
const assets=[];
const data=[];
const names=(await readdir(inputs)).filter(name=>name.endsWith('.bin')).sort();
for(const name of names){
  const bytes=await readFile(join(inputs,name));
  assets.push([name,bytes.length]);
  data.push(bytes);
}

// Keep every request small, including the spray data. Reconstruct each typed
// array at offset zero for the native Float32 and Uint32 views in the player.
const binary=Buffer.concat(data);
const parts=[];
const chunkSize=768*1024;
for(let i=0;i<binary.length;i+=chunkSize){
  const bytes=binary.subarray(i,i+chunkSize);
  const hash=sha(bytes);
  const url='data/'+hash.slice(0,24)+'.bin';
  parts.push({url,bytes:bytes.length,hash});
  files.set(url,bytes);
}

const code=await build({
  absWorkingDir:studio,entryPoints:['src/player/feature.js'],format:'iife',
  platform:'browser',target:'es2020',write:false,bundle:true,charset:'utf8',
  minify:true,treeShaking:true,loader:{'.glsl':'text'},legalComments:'none',
  define:{__STUDIO__:'false'},metafile:true,
  plugins:[{name:'film-data',setup(api){
    api.onLoad({filter:/\.bin$/},({path})=>{
      const name=basename(path);
      if(!names.includes(name)||join(inputs,name)!==path)throw Error('Unknown input '+name);
      return {contents:'export default filmAssets['+JSON.stringify(name)+'];',loader:'js'};
    });
  }}]
});
const included=Object.keys(code.metafile.inputs);
if(included.some(file=>file.startsWith('src/io/')||file.includes('/qa/'))||
    !names.every(name=>included.includes('src/assets/'+name)))throw Error('Unexpected film inputs');
const engine='export function start(filmAssets){\n'+code.outputFiles[0].text+'\n}\n';
const program='film-'+sha(engine).slice(0,20)+'.js';
files.set(program,engine);
const origin='https://2579003214-boop.github.io';
const mirror='https://raw.githubusercontent.com/2579003214-boop/tideborn/gh-pages/';
const manifest={program,assets,parts,origin,mirror};
const boot=await build({
  absWorkingDir:root,entryPoints:['web/start.js'],format:'iife',platform:'browser',
  target:'es2020',write:false,bundle:true,minify:true,charset:'utf8',legalComments:'none',
  define:{__TIDEBORN__:JSON.stringify(manifest)}
});
const js=boot.outputFiles[0].text.replace(/<\/script/gi,'<\\/script');
const css=(await transform(await read('studio/src/player/theatre.css')+'\n'+await read('web/start.css'),
  {loader:'css',minify:true})).code;
const escape=s=>s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
const licenses=await Promise.all(['three','fflate'].map(async name=>
  name+'\n'+await read('studio/node_modules/'+name+'/LICENSE')));
const meta={DRESS:css,LETTERING:paths(),LICENSES:'<pre>'+escape(licenses.join('\n\n'))+'</pre>',FEATURE:js};
const display=await read('web/loading.html');
const html=(await read('studio/src/player/theatre.html'))
  .replace("script-src 'unsafe-inline'", "script-src 'self' 'sha256-"+sha(js,'base64')+"'")
  .replace("connect-src 'none'", "connect-src 'self' "+mirror+"data/")
  .replace(/<div id="loading"[\s\S]*?(?=<div id="advice")/,()=>display)
  .replace(/__(DRESS|LETTERING|LICENSES|FEATURE)__/g,(_,key)=>meta[key]);
if(!html.includes('id="network"')||!html.includes("connect-src 'self'")||
   !html.includes("'sha256-"+sha(js,'base64')+"'")||html.match(/<\/script>/ig).length!==1||
   html.includes('location.search')||Buffer.byteLength(html)>80000)throw Error('Unexpected online shell');
files.set('.nojekyll','');
for(const name of ['LICENSE','ATTRIBUTION.md'])files.set(name,await read(name));
files.set('index.html',html);
await mkdir(join(output,'data'),{recursive:true});
for(const [name,bytes] of files)await writeFile(join(output,name),bytes);
// The deployment list lives outside the published directory. Old hashed
// files can stay in the local cache but are never accidentally uploaded.
await writeFile(join(output,'.build.json'),JSON.stringify({manifest,files:[...files.keys()]},null,2));
console.log('Online shell',Buffer.byteLength(html),'bytes, engine',Buffer.byteLength(engine),
  'bytes, media',binary.length,'bytes in',parts.length,'parts');
