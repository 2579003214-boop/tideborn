import {registerHooks} from 'node:module';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';

// Supply the same binary and shader imports as esbuild to numerical checks.
// All tests execute in Node. There is no graphics context or headless page.
registerHooks({
  load(url,context,next){
    if(url.startsWith('file:') && /\.(bin|glsl|svg)$/.test(url)){
      const path=fileURLToPath(url);
      let source;
      if(path.endsWith('.bin')){
        source='import {readFileSync} from "node:fs";export default new Uint8Array(readFileSync('+JSON.stringify(path)+'));';
      }else source='export default '+JSON.stringify(readFileSync(path,'utf8'))+';';
      return {format:'module',shortCircuit:true,source};
    }
    return next(url,context);
  }
});
