// Validate the portable artefact without starting a browser or a server.
// Parsing the script does not execute it. Compare every embedded resource
// with its original bytes, independently of the production build checks.
import assert from 'node:assert/strict';
import {readFile,readdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {Script} from 'node:vm';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import {paths} from '../src/titles/letterforms.js';

const studio=fileURLToPath(new URL('../',import.meta.url));
const project=path.dirname(studio.replace(/[\\/]$/,''));
const output=process.argv[2]?path.resolve(process.argv[2]):path.join(project,'潮生.html');
const raw=await readFile(output),html=raw.toString('utf8');
const sha=data=>createHash('sha256').update(data).digest('hex');
assert.ok(html.startsWith('<!doctype html>'));
assert.ok(!html.includes('\ufffd'));
assert.equal(html.match(/<script\b/ig)?.length,1);
assert.equal(html.match(/<\/script>/ig)?.length,1);
const [opening,code]=html.split('<script>');
const [js,closing]=code.split('</script>');
new Script(js,{filename:'tideborn.inline.js'});
assert.match(closing,/^\s*<\/body>\s*<\/html>\s*$/);
const policy=opening.match(/<meta http-equiv="Content-Security-Policy" content="([^"]+)"/i);
assert.ok(policy);
for(const directive of ["default-src 'none'","connect-src 'none'","base-uri 'none'","form-action 'none'","object-src 'none'"]){
  assert.ok(policy[1].split(';').map(x=>x.trim()).includes(directive),directive);
}
assert.equal(opening.match(/<canvas\b/ig)?.length,1);
assert.doesNotMatch(opening,/<(?:video|audio|img|object|iframe|source|embed|form|base)\b/i);
assert.doesNotMatch(opening,/\bsrc\s*=|@import|\burl\((?!['"]?#)/i);
for(const [,ref] of opening.matchAll(/\bhref="([^"]+)"/gi)){
  assert.ok(ref.startsWith('data:image/svg+xml,')||ref.startsWith('#'));
}
assert.ok(opening.includes(paths()),'title outlines');
// The release only has a volume slider. The authoring viewer has its own controls.
const ranges=opening.match(/<input\b[^>]*\btype="range"[^>]*>/gi)??[];
assert.equal(ranges.length,1);
assert.match(ranges[0],/\bid="volume"/);
assert.doesNotMatch(opening,/\bid="(?:seek|hover|position|rail|endtime)"|播放进度|\b\d\d:\d\d\b|class="duration"/);
assert.doesNotMatch(js,/\b(?:seekControls|beginScrub|endScrub|trackInUse|afterSeek)\b/);
assert.ok(opening.includes('three.js\n')&&opening.includes('fflate\n'));
assert.doesNotMatch(js,/sourceMappingURL=|Test: WebGL|location\.search|Prepared in |\/qa\/screening\.html/);
assert.doesNotMatch(js,/__STUDIO__|\b127\.0\.0\.1:\d+|[A-Za-z]:\\\\Users\\\\/);
const root=path.join(studio,'src','assets');
const names=(await readdir(root)).filter(s=>s.endsWith('.bin')).sort();
assert.equal(names.length,20);
let bytes=0;
for(const name of names){
  const asset=await readFile(path.join(root,name));
  const embedded=asset.toString('base64');
  const at=js.indexOf(embedded);
  assert.ok(at>=0,name+' is missing');
  assert.equal(js.indexOf(embedded,at+1),-1,name+' duplicated');
  bytes+=asset.length;
}
console.log('PASS   '+names.length+' embedded resources  ·  '+bytes+' bytes  ·  1 inline program  ·  connections disabled');
console.log('SHA256 '+sha(raw)+'  '+path.basename(output));
