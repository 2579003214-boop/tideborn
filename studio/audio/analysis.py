"""Find the transients and broad dynamic landmarks of the original recordings."""
from pathlib import Path
import numpy as np
import soundfile as sf
from scipy.signal import find_peaks
from scipy.ndimage import gaussian_filter1d

ROOT=Path(__file__).resolve().parent
def source(number):
    folder=ROOT/('work' if number==1 else 'originals')
    return next(folder.glob('%02d-*.wav'%number))

def cues(number):
    filename=source(number)
    y,fs=sf.read(filename,dtype='float32')
    mono=y.mean(axis=1)
    print(filename.name,len(y)/fs,'s',fs,'Hz')
    n=2048
    hop=480
    spec=np.fft.rfft(np.lib.stride_tricks.sliding_window_view(mono,n)[::hop]*np.hanning(n).astype('f'))
    a=np.abs(spec)/n
    log=np.log1p(a*1500)
    rms=20*np.log10(np.sqrt((a*a).sum(axis=1))+.000001)
    p=gaussian_filter1d(rms,5)
    flux=np.maximum(np.diff(log,axis=0),0.)
    weight=np.linspace(1.6,.15,flux.shape[1])
    flux=gaussian_filter1d(np.average(flux,weights=weight,axis=1),.95)
    thresh=np.median(flux)+np.std(flux)*(.75 if number==1 else 1.36)
    candidates=find_peaks(flux,height=thresh,distance=25)[0]
    print('Attacks', '  '.join('%5.2f(%d)'%((i+.5)*hop/fs+n/(2*fs),np.round(p[i])) for i in candidates))
    print('Loudest regions','  '.join('%5.2f(%d)'%((i+.5)*hop/fs+n/(2*fs),np.round(p[i])) for i in find_peaks(p,distance=80,prominence=1.85)[0]))
    print('Peak %.2f   rms %.2f'%(20*np.log10(abs(y).max()),10*np.log10(np.mean(y*y))))
if __name__=='__main__':
    import sys
    for i in map(int,sys.argv[1:]):
        cues(i)
