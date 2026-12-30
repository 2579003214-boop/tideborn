import {test} from 'node:test';
import assert from 'node:assert/strict';
import {gunzipSync} from 'fflate';
import raw from '../src/assets/vacancy.bin';
import rain from '../src/assets/waterContent.bin';
import {timeline} from '../src/shots/timeline.js';

const water=gunzipSync(rain).subarray(32),gap=gunzipSync(raw);
const at=(x,y,z)=>(x&127)+((y&127)<<7)+(z<<14);
test('Cloud clearance is zero at and around every non-empty region, including across both seams',()=>{
  assert.equal(water.length,256*256*96);
  assert.equal(gap.length,128*128*48);
  let occupied=0,open=0,maximum=0;
  for(let i=0;i<water.length;i++){
    if(!water[i])continue;
    occupied++;
    const location=at((i&255)>>1,((i>>8)&255)>>1,i>>17);
    if(gap[location])assert.fail('Overestimated vacancy in an occupied region');
  }
  // An occupied 2x2x2 block is zero at each of its Chebyshev neighbours.
  // The field is 2-Lipschitz on this coarser lattice. These two invariants
  // give a lower bound valid at every continuous position inside a block.
  for(let z=0;z<48;z++)for(let y=0;y<128;y++)for(let x=0;x<128;x++){
    const v=gap[at(x,y,z)];
    if(v>10)open++;
    maximum=Math.max(maximum,v);
    if(v===0)continue;
    if(v&1)assert.fail('Non-integral block length');
    for(let k=Math.max(0,z-1);k<=Math.min(z+1,47);k++){
      for(let j=y-1;j<=y+1;j++)for(let i=x-1;i<=x+1;i++){
        if(gap[at(i,j,k)]<v-2)assert.fail('Bound changes too fast');
        if(v===2){
          for(let c=0;c<2;c++)for(let b=0;b<2;b++)for(let a=0;a<2;a++){
            const id=((2*i+a)&255)+(((2*j+b)&255)<<8)+((2*k+c)<<16);
            if(water[id])assert.fail('Positive vacancy adjacent to water');
          }
        }
      }
    }
  }
  assert.ok(occupied>100000&&open>gap.length*.24&&maximum>30);
});
test('All sky shots satisfy the sign and curvature assumptions of the ray bound',()=>{
  let n=0;
  for(let i=0;i<=116*24;i++){
    const f=timeline(i/24),a=f.air;
    if(!a)continue;
    assert.ok(a.wind.w>=0&&a.scale.y>0&&a.scale.z>=0&&a.scale.w>0);
    n++;
  }
  assert.ok(n>1000);
});
