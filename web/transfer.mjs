// Parts are addressed by content. The completion map survives an in-page
// retry. CacheStorage is an optional optimisation for reloads and return visits.
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const hex=bytes=>Array.from(bytes,x=>x.toString(16).padStart(2,'0')).join('');
export async function deadline(promise,ms){
  let timer;
  try{
    return await Promise.race([promise,new Promise((_,reject)=>{
      timer=setTimeout(()=>reject(Error('Timed out')),ms);
    })]);
  }finally{clearTimeout(timer);}
}

async function checked(bytes,part){
  if(bytes.byteLength!==part.bytes)throw Error('Incomplete data');
  const digest=await crypto.subtle.digest('SHA-256',bytes);
  if(hex(new Uint8Array(digest))!==part.hash)throw Error('Unexpected data');
  return bytes;
}

async function fetchPart(part,report,attempt,idleMs,base){
  const controller=new AbortController();
  let clock;
  // Only a gap in the stream is a timeout. Slow but active links may continue.
  function arm(ms=idleMs){
    clearTimeout(clock);
    clock=setTimeout(()=>controller.abort(),ms);
  }
  arm(Math.min(idleMs,7000));
  try{
    const response=await fetch(base+part.url+(attempt?'?retry='+attempt:''),{
      credentials:'omit',signal:controller.signal,cache:attempt?'reload':'default',
      referrerPolicy:'no-referrer',redirect:'error'
    });
    if(!response.ok)throw Error('HTTP '+response.status);
    arm();
    if(!response.body)return checked(new Uint8Array(await response.arrayBuffer()),part);
    const reader=response.body.getReader();
    const bytes=new Uint8Array(part.bytes);
    let loaded=0;
    for(;;){
      const {done,value}=await reader.read();
      if(done)break;
      if(!value.byteLength)continue;
      arm();
      if(loaded+value.length>part.bytes){
        controller.abort();
        throw Error('Oversize response');
      }
      bytes.set(value,loaded);
      loaded+=value.length;
      report(loaded);
    }
    if(loaded!==part.bytes)throw Error('Truncated response');
    return checked(bytes,part);
  }finally{clearTimeout(clock);}
}

export class Transfer {
  constructor(manifest,onChange,{workers=4,idleMs=13000,retries=3,delay=350,cache=null,mirror=''}={}){
    this.manifest=manifest;
    this.onChange=onChange;
    this.workers=workers;
    this.idleMs=idleMs;
    this.retries=retries;
    this.delay=delay;
    this.cache=cache;
    this.ready=new Map();
    this.counts=new Uint32Array(manifest.parts.length);
    this.attempts=new Uint32Array(manifest.parts.length);
    this.total=manifest.parts.reduce((sum,p)=>sum+p.bytes,0);
    this.retrying=new Set();
    this.origins=mirror?['',mirror]:[''];
    this.preferred=0;
  }
  report(index,amount){
    this.counts[index]=amount;
    this.onChange(this.counts.reduce((a,b)=>a+b,0),this.total,this.retrying.size,this.preferred);
  }
  async get(index){
    if(this.ready.has(index))return;
    const part=this.manifest.parts[index];
    let data;
    if(this.cache){
      try{
        const saved=await deadline(this.cache.match(part.url),1600);
        if(saved){
          const bytes=await deadline(saved.arrayBuffer(),1600);
          try{data=await checked(new Uint8Array(bytes),part);}catch{/* Refresh a corrupt entry. */}
        }
      }catch{this.cache=null;}
    }
    if(!data){
      const first=this.preferred;
      for(let i=0;i<=this.retries;i++){
        const origin=(first+i)%this.origins.length;
        try{
          // The second origin is the exact same public branch on GitHub Raw.
          // Try its canonical URL first, without bypassing the CDN cache.
          const attempt=Math.floor(this.attempts[index]++/this.origins.length);
          data=await fetchPart(part,n=>this.report(index,n),attempt,this.idleMs,this.origins[origin]);
          break;
        }catch(error){
          if(this.preferred===origin)this.preferred=(origin+1)%this.origins.length;
          this.retrying.add(index);
          this.report(index,0);
          if(i===this.retries)throw error;
          await sleep(this.delay*2**i);
        }
      }
      if(this.cache){
        // The browser may be out of space or block private storage.
        try{this.cache.put(part.url,new Response(data)).catch(()=>{});}catch{}
      }
    }
    this.ready.set(index,data);
    this.retrying.delete(index);
    this.report(index,part.bytes);
  }
  async load(){
    if(this.busy)throw Error('Transfer already running');
    this.busy=true;
    let next=0,failed=null;
    const work=async()=>{
      while(!failed&&next<this.manifest.parts.length){
        const i=next++;
        try{await this.get(i);}catch(error){failed=error;}
      }
    };
    try{
      await Promise.all(Array.from({length:this.workers},work));
      if(failed)throw failed;
      // Concatenate in manifest order even when HTTP responses were reordered.
      const bytes=new Uint8Array(this.total);
      let at=0;
      for(let i=0;i<this.manifest.parts.length;i++){
        const block=this.ready.get(i);
        bytes.set(block,at);
        at+=block.length;
      }
      const assets=Object.create(null);
      at=0;
      for(const [name,size] of this.manifest.assets){
        assets[name]=bytes.slice(at,at+size);
        at+=size;
      }
      if(at!==bytes.length)throw Error('Manifest size mismatch');
      return assets;
    }finally{
      this.busy=false;
      this.retrying.clear();
    }
  }
}
