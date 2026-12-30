import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {readFile,writeFile,rename,stat} from 'node:fs/promises';
import {build,transform} from 'esbuild';
import {paths} from '../src/titles/letterforms.js';

const root=fileURLToPath(new URL('../',import.meta.url));
const rehearsal=process.argv.includes('--meter');
const dest=path.resolve(root,rehearsal?'qa/screening.html':'../潮生.html');
const read=x=>readFile(path.resolve(root,x),'utf8');
const htmlSafe=s=>s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
const [html,css,three,fflate,feature]=await Promise.all([
  read('src/player/theatre.html'),read('src/player/theatre.css'),
  read('node_modules/three/LICENSE'),read('node_modules/fflate/LICENSE'),
  build({
    absWorkingDir:root,entryPoints:['src/player/feature.js'],format:'iife',target:'es2020',
    platform:'browser',write:false,bundle:true,charset:'utf8',minify:!(rehearsal&&process.argv.includes('--debug')),treeShaking:true,
    loader:{'.glsl':'text','.bin':'binary'},
    define:{__STUDIO__:String(rehearsal)},legalComments:'none',metafile:true
  })
]);
const js=feature.outputFiles[0].text.replace(/<\/script/gi,m=>'<\\/'+m.slice(2));
const style=(await transform(css,{loader:'css',minify:true})).code;
const license='<pre>'+htmlSafe('three.js\n'+three+'\n\nfflate\n'+fflate)+'</pre>';
const payload={DRESS:style,LETTERING:paths(),LICENSES:license,FEATURE:js};
const output=html.replace(/__(DRESS|LETTERING|LICENSES|FEATURE)__/g,(_,key)=>payload[key]);
if(output.match(/<\/script/gi)?.length!==1||/<script[^>]+src=|<link[^>]+href=["']https?:/i.test(output))
  throw Error('The file must stand alone');
const files=Object.keys(feature.metafile.inputs);
if(!rehearsal&&files.some(s=>s.startsWith('src/io/')||s.includes('/qa/')))throw Error('Development modules in release');
if(!rehearsal&&/Test: WebGL|location\.search|Prepared in /.test(output))
  throw Error('Diagnostic switches in release');
const resources=files.filter(s=>s.startsWith('src/assets/'));
if(!resources.includes('src/assets/audio.bin'))throw Error('Missing score');
await writeFile(dest+'.part',output,'utf8');
await rename(dest+'.part',dest);
console.log(path.basename(dest),'·',((await stat(dest)).size/1048576).toFixed(2),'MiB ·',resources.length,'embedded data sets');
