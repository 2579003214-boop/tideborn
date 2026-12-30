const params=new URLSearchParams(location.search);
const canvas=document.querySelector('#screen');
function errorText(error){
  document.querySelector('output').textContent=String(error?.stack||error);
  document.body.dataset.ready='error';
}
addEventListener('error',e=>errorText(e.error||e.message));
addEventListener('unhandledrejection',e=>errorText(e.reason));
if(__STUDIO__ && params.has('rig')){
  import('./io/anatomyReview.js').then(module=>module.review(canvas,params));
} else if(__STUDIO__){
  import('./io/dailies.js').then(module=>module.inspect(canvas,params));
}
