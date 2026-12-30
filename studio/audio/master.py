"""Encode and audition the actual offline mix. Check sample count after decoding."""
import subprocess,json,re,argparse
import numpy as np
import soundfile as sf
from stage import FS,WORK,ROOT,dB,frames
from pathlib import Path
from scipy.signal import correlate

def level(path):
    report=subprocess.run(['ffmpeg','-nostats','-hide_banner','-i',str(path),'-filter:a',
        'loudnorm=I=-17:TP=-1.2:LRA=12:print_format=json','-f','null','-'],stderr=subprocess.PIPE,check=True).stderr
    data=json.loads(report[report.rfind(b'{'):report.rfind(b'}')+1])
    return [float(data['input_'+key])for key in ('i','tp','lra')]

def master(source,out):
    a,sr=sf.read(source,dtype='float32',always_2d=True)
    assert sr==FS and a.shape==(116*FS,2)
    mp3=WORK/'soundtrack.mp3'
    subprocess.run(['ffmpeg','-nostats','-v','error','-y','-i',str(source),'-c:a','libmp3lame','-ar',str(FS),
                    '-q:a','1','-map_metadata','-1','-write_xing','1','-id3v2_version','0',str(mp3)],check=True)
    binary=subprocess.run(['ffmpeg','-nostats','-v','error','-i',str(mp3),'-ar',str(FS),
                    '-ac','2','-f','f32le','pipe:1'],stdout=subprocess.PIPE,check=True).stdout
    b=np.frombuffer(binary,dtype='<f4').reshape(-1,2)
    assert b.shape==a.shape and np.isfinite(b).all()
    loud,truepk,dynamic=level(mp3)
    print(f'Encoded MP3, {len(b)/FS:.6f} s.  {loud:.2f} LUFS, peak {truepk:.2f} dBTP, range {dynamic:.2f} LU')
    print('size',mp3.stat().st_size)
    def window(t):
        i=frames(t-.24)
        p=a[i:i+24000].mean(axis=1)
        q=b[i-1600:i+25600].mean(axis=1)
        delay=np.argmax(correlate(q,p,mode='valid'))-1600
        return float(np.corrcoef(q[1600:25600],p)[0,1]),int(delay)
    for t in [1.86,6.54,8.892,14.163,18.35,22.7,27.55,37.62,41.119,44.36,49.11,54.65,
              61.23,66.89,72.65,78.25,83.84,91.62,99.12,107.27,110.0,113.5]:
        cor,delay=window(t)
        print(f'{t:7.3f}   corr={cor:7.5f}   lag={delay:3d} samples')
        assert abs(delay)<6 and cor>.96
    assert -18.5<=loud<=-15.8 and truepk<-.93
    out.write_bytes(mp3.read_bytes())

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('source',nargs='?',default='mix')
    args=parser.parse_args()
    master(WORK/(args.source+'.wav'),ROOT.parent/'src'/'assets'/'audio.bin')
