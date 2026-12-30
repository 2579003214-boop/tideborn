"""Lossless delta coding after quantization at 30 or 122 micrometres."""
from pathlib import Path
from struct import unpack_from,pack
import gzip,sys
import numpy as np
def cluster(fin,fout):
    data=Path(fin).read_bytes()
    n,fps,count,R=unpack_from('<iiii',data,0)
    tube=np.frombuffer(data,offset=16,dtype='<f4',count=count*3).reshape(-1,R,3)
    pos=16+12*count
    knots=np.r_[np.arange(25),np.arange(26,49,2),np.arange(51,107,3),106]
    nkey=len(knots)
    header=[];diffs=[]
    approx=[];places=[];bad=0
    for i in range(n):
        tick,radius,num=unpack_from('<ifi',data,pos)
        pos+=12
        points=np.frombuffer(data,offset=pos,dtype='<f4',count=num*3).reshape(-1,3)
        pos+=num*12
        first=int(np.searchsorted(knots,107-num))
        if first>=nkey-1 or radius<=0: continue
        if not np.isfinite(points).all(): raise ValueError('invalid integration')
        k=knots[first:]-(107-num)
        p=points[k].astype('f8')
        base=np.rint(p[0]*1024).astype(np.int32)
        unit=32768 if first<=22 else 8192
        v=np.rint((p-base/1024)*unit).astype(np.int32)
        # The first value and increment prime the second-order predictor.
        d=np.diff(v,axis=0,prepend=np.zeros((1,3),dtype='i4'))
        d[0]=v[0]
        delta=np.diff(d,axis=0,prepend=np.zeros((1,3),dtype='i4'))
        if np.max(np.abs(delta))>=32768: raise OverflowError()
        head=(*base,int(np.rint(radius*2200000)),first,tick)
        header.append(head)
        diffs.append(delta.astype('<i2'))
        q=base/1024+v/unit
        # Bound drift between the omitted knots, in addition to the
        # quantizer. Compare at source sample resolution.
        rec=np.stack([np.interp(np.arange(len(points)),k,col) for col in q.T],axis=1)
        res=np.linalg.norm(rec[k[0]:]-points[k[0]:],axis=1)
        approx.append(res)
        places.append(np.linalg.norm(p-q,axis=1))
    assert pos==len(data)
    hdr=np.asarray(header,dtype='i4')
    assert hdr.max()<=65535 and hdr.min()>=-32768
    hdr=hdr.astype('<i2')
    delta=np.concatenate(diffs,axis=0)
    tr=np.rint(tube*32768).astype('<i2')
    assert abs(tube).max()<.98
    out=pack('<iiiiii',len(hdr),fps,len(tube),R,nkey,len(delta))
    out+=knots.astype('<i2').tobytes()+tr.tobytes()+hdr.tobytes()
    # Zigzag, with the sparsest bit planes kept together.
    x=((delta<<1)^(delta>>15)).astype('<u2')
    out+=(x&255).astype('u1').tobytes()+(x>>8).astype('u1').tobytes()
    compressed=gzip.compress(out,compresslevel=8,mtime=0)
    Path(fout).write_bytes(compressed)
    print('gas',len(header),'segments',len(delta),'samples',nkey,'tube',tr.shape)
    print('mm, median p98 p99.9 max, after quant',np.quantile(np.hstack(places)*1000,[.5,.98,.999,1]))
    print('mm error with linear time interp',np.quantile(np.hstack(approx)*1000,[.5,.98,.999,1]))
    print('bytes',len(out),'gzip',len(compressed))
if __name__=='__main__':cluster(*sys.argv[1:3])
