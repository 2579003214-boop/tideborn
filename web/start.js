import {Transfer,deadline} from './transfer.mjs';

const manifest=__TIDEBORN__;
const el=id=>document.getElementById(id);
const loading=el('loading'),stage=el('stage'),amount=el('amount');
const explain=el('explain'),resume=el('resume');
const setStage=text=>{if(stage.textContent!==text)stage.textContent=text;};
const showDetail=text=>{if(explain.textContent!==text)explain.textContent=text;};
const mb=bytes=>(bytes/1e6).toFixed(1);
let lastChange=performance.now(),phase='preflight';
let busy=false,program,assets,transfer,engineAttempt=0;
let monitor;

function offer(title,detail,reload=false){
  phase='stopped';
  setStage(title);
  showDetail(detail);
  resume.hidden=false;
  resume.textContent=reload?'重新打开':'继续加载';
  resume.onclick=reload?()=>location.reload():run;
}

function progress(received,total,retrying,alternate){
  lastChange=performance.now();
  loading.style.setProperty('--bytes',received/total);
  const label=mb(received)+' / '+mb(total)+' MB';
  if(amount.textContent!==label)amount.textContent=label;
  setStage(received===total?'正在校验素材':alternate?'正在通过备用线路载入':retrying?'正在重试未完成的部分':'正在载入素材');
  if(navigator.onLine!==false)showDetail('');
}

function heartbeat(){
  const idle=performance.now()-lastChange;
  if(phase==='network'){
    if(navigator.onLine===false)showDetail('网络已断开，已完成的部分会保留在本页。');
    else if(idle>5500)showDetail('连接较慢，正在等待数据。也可以下载离线版，用电脑浏览器打开。');
  }else if(phase==='graphics'&&idle>20000){
    showDetail('画面准备时间较长。请确认已开启硬件加速，或用桌面版 Chrome、Edge 打开。');
    resume.textContent='重新打开';
    resume.onclick=()=>location.reload();
    resume.hidden=false;
  }
}

function observePlayer(){
  phase='graphics';
  lastChange=performance.now();
  amount.textContent='素材已载入';
  setStage('正在准备画面');
  showDetail('');
  const watch=new MutationObserver(()=>{
    if(document.body.dataset.mode!=='loading'){
      watch.disconnect();
      clearInterval(monitor);
      phase='done';
      return;
    }
    lastChange=performance.now();
    const n=Number(loading.style.getPropertyValue('--progress'));
    setStage(n>=.95?'正在点亮海面':n>=.55?'正在准备镜头':n>=.37?'正在编译着色器':
      n>=.18?'正在构建场景':'正在准备声音与画面');
    showDetail('');
    resume.hidden=true;
  });
  watch.observe(loading,{attributes:true,attributeFilter:['style']});
  watch.observe(document.body,{attributes:true,attributeFilter:['data-mode']});
  return watch;
}

function graphicsReady(){
  try{
    // Use the actual film canvas and the exact context settings from Cinema.
    const gl=el('screen').getContext('webgl2',{alpha:false,antialias:false,depth:true,
      stencil:false,powerPreference:'high-performance',premultipliedAlpha:false,preserveDrawingBuffer:false});
    return gl&&!gl.isContextLost()&&gl.getParameter(gl.MAX_3D_TEXTURE_SIZE)>=256&&
      (gl.getExtension('EXT_color_buffer_float')||gl.getExtension('EXT_color_buffer_half_float'));
  }catch{return false;}
}

async function loadEngine(){
  // Importing the module is inert until the verified asset table is supplied.
  for(let i=0;i<2;i++){
    const suffix=engineAttempt?'?retry='+engineAttempt:'';
    const url='./'+manifest.program+suffix;
    engineAttempt++;
    try{
      return await deadline(import(url),30000);
    }catch(error){if(i)throw error;}
  }
}

async function loadAssets(){
  if(!transfer){
    const mirror=location.origin===manifest.origin?manifest.mirror:'';
    transfer=new Transfer(manifest,progress,{mirror});
    try{transfer.cache=await deadline(caches.open('tideborn-media-v1'),800);}
    catch{/* CacheStorage is optional, for example in private browsing. */}
  }
  assets=await transfer.load();
  transfer.ready.clear();
  setStage('正在载入放映程序');
}

async function run(){
  if(busy)return;
  busy=true;
  resume.hidden=true;
  showDetail('');
  lastChange=performance.now();
  if(!graphicsReady()){
    offer('浏览器暂时无法绘制画面','请使用支持 WebGL 2 和浮点颜色缓冲的桌面版 Chrome 或 Edge，开启硬件加速后重试。',true);
    busy=false;
    return;
  }
  if(!window.crypto?.subtle){
    offer('无法校验素材','请使用支持安全连接的浏览器，通过 HTTPS 打开在线放映页。',true);
    busy=false;
    return;
  }
  phase='network';
  setStage(assets?'正在载入放映程序':'正在载入素材');
  if(!transfer)amount.textContent='0.0 / '+mb(manifest.parts.reduce((n,p)=>n+p.bytes,0))+' MB';
  clearInterval(monitor);
  monitor=setInterval(heartbeat,1000);
  const results=await Promise.allSettled([
    program||loadEngine().then(module=>{program=module;}),
    assets||loadAssets()
  ]);
  busy=false;
  const failure=results.find(result=>result.status==='rejected');
  if(failure){
    clearInterval(monitor);
    console.warn('Tideborn download',failure.reason);
    offer(navigator.onLine===false?'网络已断开':'加载中断',
      '请检查网络后继续加载，本页会保留已完成的部分。也可以下载离线版。');
    return;
  }
  if(!graphicsReady()){
    clearInterval(monitor);
    offer('显示设备已中断','请关闭占用大量显存的程序后重新打开。',true);
    return;
  }
  const watch=observePlayer();
  try{
    program.start(assets);
    assets=null;
    transfer=null;
  }catch(error){
    console.warn('Tideborn startup',error);
    watch.disconnect();
    clearInterval(monitor);
    offer('放映程序未能启动','请用桌面版 Chrome 或 Edge 打开，并检查浏览器硬件加速设置。',true);
  }
}
run().catch(error=>{
  console.warn('Tideborn bootstrap',error);
  clearInterval(monitor);
  offer('启动中断','请重新打开页面，或下载离线版。',true);
});
