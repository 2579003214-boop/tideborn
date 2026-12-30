"""Expand only the pairs which passed inside the articulated envelope."""
from pathlib import Path
from sys import argv
import csv
import numpy as np

folder=Path(argv[1]) if len(argv)>1 else Path('qa/tmp/flight')
initial=float(argv[2]) if len(argv)>2 else .337
n=int(np.fromfile(folder/'targets.f32',dtype='<f4',count=1)[0])
path=folder/'spacings.f32'
if path.exists() and len(argv)<=2:
    radius=np.fromfile(path,dtype='<f4').reshape(n,n)
else:
    radius=np.full((n,n),initial,dtype='<f4')
pairs={}
with (folder/'clearance.csv').open() as src:
    for rec in csv.DictReader(src):
        a,b=sorted([int(rec['a']),int(rec['b'])])
        pairs[a,b]=max(pairs.get((a,b),0.),float(rec['importance']))
for (i,j),w in pairs.items():
    radius[i,j]=radius[j,i]=min(.999,max(.773+.05*min(1,w),.108+radius[i,j]))
radius.tofile(path)
print('Observed contacts',len(pairs),'extra envelopes',int(np.count_nonzero(radius>initial)//2))
