import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {Meridian} from '../src/sea/meridian.js';
import {Parcels} from '../src/sea/parcelData.js';
import {FloodField} from '../src/sea/flood.js';
import {Comb} from '../src/sea/comb.js';
import calm from '../src/assets/hush.bin';
import sky from '../src/assets/waterContent.bin';

// Independent CSV measurements are taken before quantization, in the
// simulation's own coordinates. These checks use the actual playback readers.
function report(name){
  const url=new URL('../qa/measurements/'+name+'.csv',import.meta.url);
  const [head,...body]=readFileSync(url,'utf8').trim().split(/\r?\n/);
  const fields=head.replace(/^# /,'').split(',');
  return body.map(line=>{
    const row=line.split(',');
    assert.equal(row.length,fields.length);
    assert.ok(row.every(value=>value.trim()!==''&&Number.isFinite(+value)));
    return Object.fromEntries(fields.map((key,i)=>[key,+row[i]]));
  });
}
function near(actual,expected,epsilon){
  assert.ok(Math.abs(actual-expected)<epsilon,actual+' vs '+expected);
}

for(const [name,asset,skip] of [['impact',undefined,4],['return',calm,5]]){
  test(name+' keeps all meridian times, axial heights and arc lengths after packing',()=>{
    const table=report(name),guide=report(name+'-section');
    const m=new Meridian(asset),v=new Float32Array(m.n*4);
    assert.equal(m.m,guide.length);
    assert.equal(table.length,m.m+skip);
    for(let i=0;i<m.m;i++){
      const entry=guide[i],raw=table[i+skip],time=m.start+i*m.step;
      assert.equal(raw.sample,i+skip);
      near(raw.time,time,.000006);
      near(entry.t,time,.000006);
      m.trace(time,v);
      near(v[1],entry.axis,.00008);
      let length=0;
      for(let j=4;j<v.length;j+=4)length+=Math.hypot(v[j]-v[j-4],v[j+1]-v[j-3]);
      near(length,entry.length,.00030);
    }
  });
}
test('Connected sea, free spray and wingtip fields stay on the measured solver clocks',()=>{
  const sea=report('breach'),feather=report('quill');
  const a=new FloodField(),b=new Parcels(),c=new Comb();
  // Each process saves a different stride of the same physical clock.
  assert.equal(sea.length,2*(a.k-1)+1);
  assert.equal(sea.length,3*b.last+1);
  assert.equal(feather.length,c.n);
  for(const [series,start,dt,stride] of [
    [sea,a.start,a.step,2],[sea,b.start,b.step,3],[feather,c.start,c.dt,1]
  ]){
    for(let j=0;j<series.length;j+=stride){
      const sample=series[j];
      assert.equal(sample.index,j);
      assert.equal(sample.markers,series[0].markers);
      near(start+dt*(j/stride),sample.time,.000006);
    }
  }
});
test('The cloud volume selects the recorded convection time with 40.5 percent cover',()=>{
  const forecast=report('weather'),src=gunzipSync(sky);
  const [time]=new Float32Array(src.buffer,src.byteOffset+16,4);
  assert.equal(forecast.length,10);
  const selected=forecast.filter(entry=>entry.t===time);
  assert.equal(selected.length,1);
  assert.equal(selected[0].index,3);
  near(selected[0].coverage,.405,.0005);
});
