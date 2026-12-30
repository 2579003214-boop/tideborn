"""A small tile of rank-ordered samples for the lens and light integrator.
No scene images are sampled. Each threshold produces a dispersed pattern.
"""
from pathlib import Path
import numpy as np

def tile(n=128, sigma=1.66, seed=23482):
    rng = np.random.default_rng(seed)
    y, x = np.mgrid[:n, :n]
    distance = np.minimum(x, n-x)**2+np.minimum(y, n-y)**2
    kernel = np.exp(-distance/(2*sigma*sigma))
    whole = np.tile(kernel, (2, 2))
    def corner(k):
        j, i = divmod(k, n)
        return whole[n-j:2*n-j, n-i:2*n-i]
    field = np.zeros((n,n),np.float64)
    bits = np.zeros((n,n),bool)
    def flip(k):
        bits.flat[k] = not bits.flat[k]
        if bits.flat[k]:
            field[:] += corner(k)
        else:
            field[:] -= corner(k)
    def dense():
        return np.argmax(np.where(bits,field,-1))
    def sparse():
        return np.argmin(np.where(~bits,field,np.inf))
    start = int(n*n*.093)
    for k in rng.choice(n*n, start, replace=False):
        flip(k)
    for _ in range(n*n):
        high = dense()
        flip(high)
        low = sparse()
        flip(low)
        if low == high:
            break
    ranks = np.zeros((n,n),np.uint16)
    initial = bits.copy(), field.copy()
    for i in range(start-1, -1, -1):
        idx=dense()
        ranks.flat[idx]=i
        flip(idx)
    bits[:],field[:]=initial
    for i in range(start,n*n):
        idx=sparse()
        ranks.flat[idx]=i
        flip(idx)
    assert np.array_equal(np.sort(ranks,axis=None),np.arange(n*n))
    pattern=(ranks.astype(np.uint32)*256//(n*n)).astype(np.uint8)
    delta=np.fft.fft2(pattern.astype('f')/255-.5)
    power=np.abs(delta)**2
    low=np.sqrt(distance)>0
    low &= np.sqrt(distance)<.087*n
    high=np.sqrt(distance)>.38*n
    ratio=power[low].mean()/power[high].mean()
    print('Low / high frequency power',round(float(ratio),6))
    assert ratio<.038
    return pattern

if __name__=='__main__':
    root=Path(__file__).parents[2]
    out=root/'src/assets'
    out.mkdir(parents=True,exist_ok=True)
    tile().tofile(out/'rank.bin')
