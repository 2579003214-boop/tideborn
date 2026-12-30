// Rebuild the pairwise flight envelope from the small, reviewed list.
// No trajectory or render target from an earlier session is required.
import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';

const dir=process.argv[2]||'qa/tmp/flight';
const cards=readFileSync(join(dir,'targets.f32'));
const count=cards.readFloatLE(0),samples=cards.readFloatLE(4),stride=cards.readFloatLE(16);
if(count!==1048||stride!==12||samples!==451||cards.length!==4*(8+count*(stride+3*samples))){
  throw Error('The reviewed pairs apply to the original 1,048 birds and their original indices.');
}
const radii=new Float32Array(count*count).fill(.337);
const [header,...rules]=readFileSync(new URL('./spacing.csv',import.meta.url),'utf8').trim().split(/\r?\n/);
if(header!=='first,second,radius')throw Error('Unexpected pair table');
const seen=new Set();
for(const line of rules){
  const fields=line.split(',').map(Number);
  const [a,b,r]=fields,index=a*count+b;
  if(fields.length!==3||!Number.isInteger(a)||!Number.isInteger(b)||a<0||b>=count||b<=a||
      !(r>.337&&r<=1)||seen.has(index))throw Error('Check pair '+line);
  radii[index]=radii[b*count+a]=r;
  seen.add(index);
}
writeFileSync(join(dir,'spacings.f32'),new Uint8Array(radii.buffer));
console.log(count+' birds, '+seen.size+' additional pair constraints');
