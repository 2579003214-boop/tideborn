import http from 'node:http';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import fs from 'node:fs/promises';
import {build} from 'esbuild';

const root = fileURLToPath(new URL('../', import.meta.url));
const port = Number(process.env.TIDE_PORT || 49612);
const documents = new Map([
  ['/', 'src/index.html'],['/film.html','../潮生.html'],
  ['/review.html','qa/review.html'],['/qa/check.html','qa/check.html'],
  ['/qa/screening.html','qa/screening.html']
]);
const headers = {'Cache-Control':'no-store','X-Content-Type-Options':'nosniff',
  'Cross-Origin-Resource-Policy':'same-origin','Referrer-Policy':'no-referrer'};
http.createServer(async (req,res)=>{
  try {
    if(!['GET','HEAD'].includes(req.method)||![`127.0.0.1:${port}`,`localhost:${port}`].includes(req.headers.host)){
      res.writeHead(403,headers);res.end();return;
    }
    const url = new URL(req.url, 'http://localhost');
    const name = decodeURIComponent(url.pathname);
    if (name === '/favicon.ico') {res.writeHead(204,headers);res.end();return;}
    let out;
    if (name === '/dev.js') {
      const result = await build({
        entryPoints:[path.resolve(root,'src/main.js')],
        bundle:true, write:false, format:'iife', target:'es2020',
        loader:{'.glsl':'text','.bin':'binary','.svg':'text'},
        define:{__STUDIO__:'true'}, sourcemap:false, legalComments:'none'
      });
      out = result.outputFiles[0].contents;
    } else if (documents.has(name)) {
      out=await fs.readFile(path.resolve(root,documents.get(name)));
    } else {res.writeHead(404,headers);res.end();return;}
    res.writeHead(200,{...headers,'Content-Type':name==='/dev.js'?
      'text/javascript; charset=utf-8':'text/html; charset=utf-8'});
    res.end(out);
  }catch(e){
    res.writeHead(404,{...headers,'Content-Type':'text/plain; charset=utf-8'});
    if(e.code!=='ENOENT')console.error(e);
    res.end('Not found');
  }
}).listen(port,'127.0.0.1',()=>console.log('Local review at http://127.0.0.1:'+port+'/'));
