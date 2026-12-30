"""Non-destructive stereo timeline, operating on the seven original Sound takes.
All rates and levels are explicit. Nothing is recorded from the computer.
"""
from pathlib import Path
from functools import lru_cache
from dataclasses import dataclass
from fractions import Fraction
import math,subprocess,hashlib
import numpy as np
import soundfile as sf
from scipy import signal,ndimage,interpolate,fft
from analysis import ROOT,source
FS=48000
WORK=ROOT/'work'
EDIT=WORK/'edits'
EDIT.mkdir(exist_ok=True,parents=True)
F=np.float32
STEREO=2
def frames(n):return int(round(n*FS))
def amplitude(db):return np.exp2(np.asarray(db,dtype=F)/F(6.020599913))
def dB(x):return 20*np.log10(np.maximum(1.e-9,x))
def peak(a):return dB(np.max(abs(a)))
def rms(a):return dB(np.sqrt(np.mean(a*a)))

@lru_cache(maxsize=7)
def take(no):
    a,rate=sf.read(source(no),dtype='float32',always_2d=True)
    if rate!=FS or a.shape[1]!=2:raise ValueError('Source must be 48 kHz stereo.')
    if no in (2,5):
        # These recordings were largely out of polarity between channels.
        a[:,1]*=-1
    return a

def split(signal2):
    return .5*(signal2[:,0]+signal2[:,1]),.5*(signal2[:,0]-signal2[:,1])
def stereo(mid,side):return np.stack([mid+side,mid-side],axis=1)
def filt(x,freq,kind='highpass',order=2):
    sos=signal.butter(order,freq,btype=kind,fs=FS,output='sos')
    return signal.sosfilt(sos,x,axis=0).astype(F)
def curve(times,n,origin=0):
    if isinstance(times,(int,float)):return F(times)
    x,y=np.array(times,dtype=float).T
    lo,hi=x[0],x[-1]
    fn=interpolate.PchipInterpolator(x,y)
    step=32 if np.min(np.diff(x))>.007 else 4
    k=np.arange(0,n+step,step)
    v=fn((k/FS+origin).clip(lo,hi))
    return np.interp(np.arange(n),k,v).astype(F)
def size_signal(a,n):
    if len(a)<n:return np.pad(a,((0,n-len(a)),(0,0)))
    return a[:n].copy()

def warp(x,rate,pitch=None,mode='standard'):
    if pitch is None or abs(pitch-rate)<1.e-5:
        if abs(rate-1.)<1.e-6:return x.copy()
        f=Fraction(1/rate).limit_denominator(960)
        return signal.resample_poly(x,f.numerator,f.denominator,axis=0,window=('kaiser',8.6)).astype(F)
    # Cache the offline audio edit, never an image or a screen recording.
    token=hashlib.blake2b(x.tobytes()+repr((rate,pitch,mode,1)).encode(),digest_size=12).hexdigest()
    target=EDIT/(token+'.wav')
    if target.exists():return sf.read(target,dtype='float32')[0]
    smooth='window=long:transients=smooth:detector=soft:smoothing=on' if mode=='wash' else 'window=standard:transients=mixed'
    cmd=['ffmpeg','-hide_banner','-nostats','-v','error','-f','f32le','-ac','2','-ar',str(FS),'-i','pipe:0',
         '-af',f'rubberband=tempo={rate}:pitch={pitch}:channels=together:pitchq=quality:'+smooth,'-f','f32le','pipe:1']
    out=subprocess.run(cmd,input=np.ascontiguousarray(x,dtype='<f4').tobytes(),stdout=subprocess.PIPE,check=True).stdout
    a=np.frombuffer(out,dtype='<f4').reshape(-1,2).copy()
    if abs(len(a)-len(x)/rate)>FS*.34:raise ValueError('Unexpected audio duration')
    sf.write(target,a,FS,subtype='FLOAT')
    return a

def stereo_room(s,rt,delay,seed,absorb):
    # Sparse reflections followed by a decaying diffuse tail. All impulses
    # are derived from this timing model. The input is the sole audio source.
    rng=np.random.default_rng(seed)
    t=np.arange(frames(rt),dtype=F)/F(FS)
    def tail():
        noise=rng.normal(size=len(t)).astype(F)
        env=np.exp(-6.907755*t/rt)*(1.-np.exp(-t*71.))
        a=filt(noise,absorb,'lowpass',2)*env
        a+=.22*noise*env**F(2.2)
        a=filt(a,77)
        a*=F(.43/np.sqrt(np.sum(a*a)))
        a=np.pad(a,(frames(delay),0))
        for j in range(11):
            k=frames(delay*.822+.0075*j+rng.uniform(0,.014))
            a[k]+=rng.choice([-.119,.119])*.93**j
        return a
    mono,sides=split(s)
    def response(ir,a):return signal.oaconvolve(a,ir,mode='full')[:len(mono)].astype(F)
    h1=tail();h2=tail();h3=tail()
    common=response(h1,mono)
    side=response(h3,.67*sides)
    return np.stack([.766*common+response(h2,mono)+side,.766*common+response(h3,mono)-side],axis=1)

def mix_at(output,a,at,gain=1):
    i=frames(at)
    n=min(len(output)-max(0,i),len(a)-max(0,-i))
    if n>0:output[max(0,i):max(0,i)+n]+=a[max(-i,0):max(-i,0)+n]*gain
def fades(x,fadein,fadeout):
    a=min(len(x),max(1,frames(fadein)));b=min(len(x),max(1,frames(fadeout)))
    x[:a]*=np.sin(np.linspace(0,.5*np.pi,a,dtype=F))[:,None]**2
    x[-b:]*=np.cos(np.linspace(0,.5*np.pi,b,dtype=F))[:,None]**2
    return x
@dataclass
class Event:
    name:str
    source:int
    start:float
    end:float
    peak:float
    rms:float
    route:str

def limit(x,ceiling=-1.9):
    # Half-millisecond detector, 6 ms look-ahead, 113 ms release. Shared
    # gain for both channels keeps a moving source in the correct location.
    hop=24
    a=np.max(np.abs(x),axis=1)
    block=np.pad(a,(0,(-len(a))%hop)).reshape(-1,hop).max(axis=1)
    hot=np.maximum(.0,dB(block)-ceiling)
    hot=ndimage.maximum_filter1d(hot,29)
    v=0.
    for i in range(len(hot)):
        v=max(float(hot[i]),v*.995584)
        hot[i]=v
    hot=ndimage.gaussian_filter1d(hot,3)
    a=amplitude(-hot)
    x*=np.interp(np.arange(len(x)),np.arange(len(hot))*hop,a).astype(F)[:,None]
    return x,hot

class Board:
    def __init__(self,duration):
        self.duration=duration
        self.shape=(frames(duration),2)
        self.tracks={}
        self.events=[]
        self.sends={}
        self.rooms={'shell':(2.08,.021,23567,6610),'chasm':(5.93,.049,75643,3120),'sky':(7.3,.082,64275,4970)}
    def blank(self):return np.zeros(self.shape,dtype=F)
    def put(self,name,no,at,volume=0,*,start=0,end=None,rate=1.,pitch=None,mode='standard',
              fade=(.007,.136),width=1.,pan=0,weight=0,hi=None,lo=None,reverse=False,
              send=None,delay=None,track='fx',flip=False,hit=None,phases=None):
        # By default 'at' is the start. With a hit-defined edit, it is
        # the instant corresponding to 'hit' in the original take.
        raw=take(no)
        if end==None:end=len(raw)/FS
        if hit is not None:at-=((end-hit) if reverse else (hit-start))/rate
        if at>=self.duration:return
        a,b=frames(start),frames(end)
        if a<0 or b>len(raw) or b<=a:raise ValueError((name,a,b,len(raw)))
        x=raw[a:b]
        if reverse:x=x[::-1]
        if flip:x=x[:,::-1]
        x=warp(x,rate,pitch,mode)
        if hi:x=filt(x,hi,'highpass')
        if lo:x=filt(x,lo,'lowpass')
        n=len(x)
        if phases:
            for hz,values in phases:
                dull=filt(x,hz,'lowpass')
                wet=curve(values,n,at)
                x=dull+(x-dull)*wet[:,None]
        m,s=split(x)
        mid=m+curve(weight,n,at)*s
        side=s*curve(width,n,at)
        x=stereo(mid,side)
        fader=curve(volume,n,at)
        gain=amplitude(fader)
        x*=gain if np.ndim(gain)==0 else gain[:,None]
        if not isinstance(pan,(int,float)) or pan!=0:
            phi=(curve(pan,n,at).clip(-1,1)+1.)*(np.pi/4)
            x[:,0]*=np.cos(phi)*math.sqrt(2)
            x[:,1]*=np.sin(phi)*math.sqrt(2)
        fades(x,*fade)
        if track not in self.tracks:self.tracks[track]=self.blank()
        out=self.tracks[track]
        mix_at(out,x,at)
        self.events.append(Event(name,no,at,at+len(x)/FS,peak(x),rms(x),track))
        if send:
            for key,db in send.items():
                if key not in self.sends:self.sends[key]=self.blank()
                mix_at(self.sends[key],x,at,amplitude(db))
        if delay:
            for dt,db,opposite in delay:
                mix_at(out,x[:,::-1] if opposite else x,at+dt,amplitude(db))
    def export(self,path,*,boost=0,debug=False):
        combined=self.blank()
        def info(name,t):
            print(f'{name:12}   pk {peak(t):6.2f}  rms {rms(t):6.2f} dBFS',flush=True)
        for name,t in self.tracks.items():
            combined+=t
            info(name,t)
        for key,feed in self.sends.items():
            reverb=stereo_room(feed,*self.rooms[key])
            combined+=reverb
            info(key,reverb)
        combined=filt(combined,27,'highpass',3)
        m,s=split(combined)
        s=filt(s,131,'highpass',2)
        combined=stereo(m,s)
        gain=amplitude(curve(boost,len(combined)))
        combined*=gain if np.ndim(gain)==0 else gain[:,None]
        info('pre',combined)
        out,amount=limit(combined)
        if self.duration>=116:fades(out,.082,2.091)
        else:fades(out,.082,.089)
        info('stereo',out)
        info('mono',out.mean(axis=1))
        print('limiter peak',round(float(max(amount)),2),'p99',round(float(np.percentile(amount,99)),2),
              'correlation',round(float(np.corrcoef(out.T)[0,1]),3),flush=True)
        assert np.all(np.isfinite(out))
        if debug:
            with open(Path(path).with_suffix('.txt'),'w',encoding='utf-8') as f:
                for e in sorted(self.events,key=lambda e:e.start):
                    print(f'{e.start:8.3f}–{e.end:8.3f}  {e.source:02d}  {e.route:9s} pk {e.peak:6.2f} rms {e.rms:6.2f} {e.name}',file=f)
            self.report(out,amount)
        sf.write(path,out,FS,subtype='PCM_24')
        return out
    def report(self,a,amt):
        print('      pk   rms  mono  side  corr   limit')
        for i in range(0,int(np.ceil(self.duration)),2):
            x=a[frames(i):frames(i+2)]
            l=amt[i*2000:(i+2)*2000]
            m,s=split(x)
            print('%3d %5.1f %5.1f %5.1f %5.1f   %.2f  %.1f'%(i,peak(x),rms(x),rms(m),rms(s),np.corrcoef(x.T)[0,1],max(l)))
