import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {N,reverseBits,spectrum,fftInput,BANDS,evaluateBand,dispersion} from '../src/sea/spectrum.js';

function near(a,b,e=1e-7){assert.ok(Math.abs(a-b)<=e, a+' ≠ '+b+' ± '+e);}
test('Reverse-index FFT staging is a complete involution in both axes',()=>{
  for(const n of [4,16,N]){
    const seen=new Set();
    for(let i=0;i<n;i++){
      const j=reverseBits(i,n);
      assert.equal(reverseBits(j,n),i);
      assert.ok(j<n && !seen.has(j));seen.add(j);
    }
  }
  const start=fftInput(N);
  for(let b=0;b<3;b++){
    const {h0,k}=spectrum(b);
    for(let j=0;j<N;j++)for(let i=0;i<N;i++){
      const src=(j*N+i)*4;
      const dst=((reverseBits(j)*3+b)*N+reverseBits(i))*4;
      for(let m=0;m<4;m++){
        assert.equal(h0[src+m],start.h0[dst+m]);
        assert.equal(k[src+m],start.k[dst+m]);
      }
    }
  }
});
test('Capillary / gravity phase velocity respects both limiting cases',()=>{
  assert.equal(dispersion(0),0);
  near(dispersion(.000001)/.000001,Math.sqrt(9.81*48),1e-6);
  near(dispersion(.54),Math.sqrt(9.81*.54),.00001);
  assert.ok(dispersion(1000)>2.*Math.sqrt(9.81*1000));
});
for(let band=0;band<3;band++){
  const b=BANDS[band],data=spectrum(band),L=b.length;
  test(L+' m spectrum has no DC displacement or directional bias in the mean',()=>{
    let energy=0;
    const {k,h0}=data;
    for(let j=0;j<N;j++)for(let i=0;i<N;i++){
      const p=4*(j*N+i),q=4*((N-j)%N*N+(N-i)%N);
      assert.equal(h0[p+2],h0[q]);
      assert.equal(h0[p+3],-h0[q+1]);
      assert.equal(k[p+3],k[q+3]);
      if((i===0 && j===0)||i===N/2||j===N/2)assert.equal(Math.abs(h0[p])+Math.abs(h0[p+1]),0);
      energy+=2.*(h0[p]**2+h0[p+1]**2);
    }
    near(Math.sqrt(energy),b.rms,3e-8*b.rms);
  });
  test(L+' m phase, velocity, slopes and periodic wrap agree',()=>{
    const dt=.000018,dp=L*.00000051;
    for(const [t,x,z] of [[0,0,0],[4.53,-37.83,2.1],[.043,1.618,-.067],[105.61,-15.81,.002]]){
      const at=(a=0,p=0,q=0)=>evaluateBand(data,t+a,x+p,z+q,L);
      const sample=at();
      near(sample.slopeX,(at(0,dp).height-at(0,-dp).height)/(2*dp),3e-7);
      near(sample.slopeZ,(at(0,0,dp).height-at(0,0,-dp).height)/(2*dp),3e-7);
      near(sample.velocity,(at(dt).height-at(-dt).height)/(2*dt),3e-7);
      near(sample.height,at(0,L,2*L).height,1e-9);
    }
  });
}
