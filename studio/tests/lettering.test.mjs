import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {Scene} from 'three';
import {timeline} from '../src/shots/timeline.js';
import {DURATION} from '../src/core/frame.js';
import {marks,WIDTH,HEIGHT,paths} from '../src/titles/letterforms.js';
import {cutLettering,outline} from '../src/titles/contour.js';
import {droplets,Inscription} from '../src/titles/ink.js';

test('The cover SVG and the cinematic distance field use the same complete outlines',()=>{
  const data=paths(),edges=marks.flatMap(outline);
  assert.equal(marks.length,32);
  assert.equal(data.match(/<path /g).length,marks.length);
  assert.equal(marks.filter(m=>m.part===3).length,8);
  assert.ok(edges.length>1500);
  for(const mark of marks){
    assert.ok(data.includes('d="'+mark.d+'"'));
    const contour=outline(mark);
    for(const [x,y,u,v] of contour){
      assert.ok(x>0&&x<WIDTH&&u>0&&u<WIDTH&&y>0&&y<HEIGHT&&v>0&&v<HEIGHT);
      assert.ok((u-x)**2+(v-y)**2>0);
    }
  }
});
test('Ink counters stay open, the border is clear and all 4661 motes land on lettering',()=>{
  const {z,nx,ny}=cutLettering(),roman=marks.filter(m=>m.part===3);
  const sample=(index,x,y)=>z[Math.floor((roman[index].y+y)*.5)*nx+Math.floor((roman[index].x+x)*.5)];
  for(const [index,x,y] of [[2,54,54],[4,51,21],[4,51,74],[5,51,48],[6,51,24]]){
    assert.ok(sample(index,x,y)<64);
    assert.ok(sample(index,index===5?13:21,y)>145);
  }
  for(let j=0;j<ny;j++){
    assert.ok(z[nx*j]<22&&z[nx*(j+1)-1]<22);
  }
  const a=droplets(z,nx,ny),b=droplets(z,nx,ny);
  const st=a.attributes.aLand;
  assert.equal(st.count,4661);
  assert.deepEqual(st.array,b.attributes.aLand.array);
  assert.deepEqual(a.attributes.aFlow.array,b.attributes.aFlow.array);
  let alphabet=0,seal=0;
  for(let i=0;i<st.count;i++){
    const u=st.getX(i),v=st.getY(i);
    assert.ok(z[Math.floor(ny*v)*nx+Math.floor(nx*u)]>=132);
    if(v>.85)alphabet++;
    else if(Math.abs(u-.5)<.04)seal++;
  }
  assert.ok(alphabet>221&&seal>18);
});
test('The final title holds long enough to read and exits to a black screen',()=>{
  const title=new Inscription({scene:new Scene(),u:{}});
  let hold=0,prior=1;
  for(let i=0;i<=9*120;i++){
    const t=DURATION-9+i/120,f=timeline(t);
    title.update(f);
    if(t<109.23)assert.ok(!title.dust.visible&&!title.mark.visible);
    if(f.title>.999&&f.fade>.955)hold++;
    assert.ok(f.fade<=prior+1.e-8);
    prior=f.fade;
  }
  assert.ok(hold>2*120);
  assert.equal(prior,0);
  assert.ok(!title.mark.visible&&!title.dust.visible);
});
