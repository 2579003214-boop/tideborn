import assert from 'node:assert/strict';
import test from 'node:test';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {runInNewContext} from 'node:vm';
import {Transfer,deadline} from './transfer.mjs';

const read=path=>readFile(new URL('../'+path,import.meta.url));
const sha=(input,enc='hex')=>createHash('sha256').update(input).digest(enc);
const {manifest,files}=JSON.parse(await read('.pages/.build.json'));
const shell=(await read('.pages/index.html')).toString();
const boot=shell.split('<script>')[1].split('</script>')[0];
const sample=['abc','defg','hij'];
const plan={
  assets:[['one',5],['two',5]],
  parts:sample.map((s,i)=>({url:'block'+i,bytes:s.length,hash:sha(s)}))
};
const id=url=>Number(url[5]);
const noOp=()=>{};
const mock=(t,fn)=>t.mock.method(globalThis,'fetch',fn);
const check=data=>{
  assert.equal(Buffer.from(data.one).toString(),'abcde');
  assert.equal(Buffer.from(data.two).toString(),'fghij');
  assert.equal(data.two.byteOffset,0);
  assert.equal(data.one.buffer.byteLength,5);
};

test('A small, self-contained bootstrap runs before the film, without a timeline',()=>{
  assert.ok(Buffer.byteLength(shell)<80000);
  assert.ok(shell.includes("'sha256-"+sha(boot,'base64')+"'"));
  assert.ok(shell.includes("connect-src 'self'"));
  assert.equal(shell.match(/type="range"/g).length,1);
  assert.match(shell,/id="volume"/);
  assert.doesNotMatch(shell,/<video|id="seek"|<iframe|<script src=|location\.search/i);
  assert.equal(files.length,manifest.parts.length+5);
  assert.ok(files.every(file=>/^(?:index\.html|\.nojekyll|LICENSE|ATTRIBUTION\.md|film-[a-f0-9]{20}\.js|data\/[a-f0-9]{24}\.bin)$/.test(file)));
});

test('Missing WebGL or float support is reported before any requests',()=>{
  for(const gl of [null,{isContextLost:()=>false,getParameter:()=>1024,getExtension:()=>null}]){
    const nodes=new Map();
    let requests=0;
    const context={
      document:{getElementById(id){
        if(!nodes.has(id))nodes.set(id,{getContext:()=>gl});
        return nodes.get(id);
      }},
      performance,fetch:()=>{requests++;},window:{crypto},console,clearInterval
    };
    runInNewContext(boot,context,{timeout:1000});
    assert.match(nodes.get('stage').textContent,/无法绘制/);
    assert.match(nodes.get('explain').textContent,/WebGL 2/);
    assert.equal(nodes.get('resume').hidden,false);
    assert.equal(requests,0);
  }
});

test('The browser receives all 20 original files, byte for byte, via bounded requests',async t=>{
  let calls=0,busy=0,peak=0,received=0;
  mock(t,async url=>{
    calls++;busy++;
    peak=Math.max(peak,busy);
    const data=await read('.pages/'+url);
    assert.ok(data.length<=768*1024);
    busy--;
    return new Response(data);
  });
  const data=await new Transfer(manifest,n=>{assert.ok(n>=received);received=n;}).load();
  assert.equal(Object.keys(data).length,20);
  assert.equal(calls,manifest.parts.length);
  assert.ok(peak<=5&&peak>1);
  assert.equal(received,manifest.parts.reduce((n,p)=>n+p.bytes,0));
  for(const [name] of manifest.assets){
    assert.deepEqual(Buffer.from(data[name]),await read('studio/src/assets/'+name));
    assert.equal(data[name].byteOffset,0);
  }
});

test('Bad checksum, truncated response and HTTP failure are retried independently',async t=>{
  const calls=[0,0,0];
  mock(t,async url=>{
    const i=id(url);
    if(++calls[i]>1)return new Response(sample[i]);
    return [new Response('ABC'),new Response('d'),new Response('x',{status:503})][i];
  });
  check(await new Transfer(plan,noOp,{delay:1}).load());
  assert.deepEqual(calls,[2,2,2]);
});

test('Manual retry preserves completed chunks even when storage is unavailable',async t=>{
  const hits=[0,0,0];
  mock(t,async url=>{
    const i=id(url);
    if(++hits[i]===1&&i===2)throw Error('offline');
    return new Response(sample[i]);
  });
  const x=new Transfer(plan,noOp,{workers:1,retries:0,cache:{match:()=>Promise.reject(Error('denied'))}});
  await assert.rejects(x.load(),/offline/);
  assert.equal(x.ready.size,2);
  check(await x.load());
  assert.deepEqual(hits,[1,1,2]);
});

test('Only missing or invalid cached data is requested',async t=>{
  const hits=[];
  mock(t,async url=>{hits.push(url);return new Response(sample[id(url)]);});
  const cache={
    match:async url=>new Response(id(url)===1?'boom':sample[id(url)]),
    put:async()=>{throw Error('quota');}
  };
  check(await new Transfer(plan,noOp,{cache}).load());
  assert.deepEqual(hits,['block1']);
});

test('A stalled connection is interrupted and retried',async t=>{
  let first=true;
  mock(t,async(url,{signal})=>{
    if(!first)return new Response(sample[id(url)]);
    first=false;
    return new Promise((_,reject)=>signal.addEventListener('abort',()=>reject(Error('aborted'))));
  });
  check(await new Transfer(plan,noOp,{idleMs:20,delay:2}).load());
  await assert.rejects(deadline(new Promise(()=>{}),10),/Timed out/);
});

test('A stalled Pages connection switches to Raw without sending credentials or losing checksums',async t=>{
  const calls=[];
  const base=manifest.mirror;
  mock(t,async(url,options)=>{
    calls.push(url);
    assert.equal(options.credentials,'omit');
    assert.equal(options.referrerPolicy,'no-referrer');
    if(!url.startsWith(base))throw Error('Pages unreachable');
    return new Response(sample[id(url.slice(base.length))]);
  });
  check(await new Transfer(plan,noOp,{workers:1,delay:1,mirror:base}).load());
  assert.deepEqual(calls,['block0',base+'block0',base+'block1',base+'block2']);
  assert.ok(shell.includes("connect-src 'self' "+base+"data/"));
});
