"""Generate a few botanical skeletons for the submerged gallery.

A growth front spends its nutrient supply on a fluttering plane, or in a
small three-dimensional crown. Adjacent tips can fuse to form lace. Only
centre-lines and tube radii are shipped. Primary and secondary shapes are
fully articulated in the player's tidal current.
"""
from pathlib import Path
import math, struct, gzip, sys
import numpy as np
from scipy.spatial import cKDTree

def length(v):return np.linalg.norm(v,axis=-1)
def unit(v):return v/np.maximum(1.e-8,length(v)[...,None])
def expand(v,t):
    return np.repeat(v,t,axis=0)
def deform(p,wind,flatten):
    x,y,z=p.T
    r=np.clip(y,0.,1.)**1.22
    swell=(np.sin(x*7.54+y*3.41+wind)*.087+
           np.cos(x*9.26-y*2.18+wind)*.048+r*.071)
    k=np.sin(y*18.+x*3.32+wind*.26)*.045
    z=z+(swell*(.37+.63*r)+k*r)*flatten
    x=x+.07*r*np.cos(y*3.4+wind)+.071*y*np.sin(wind*4.)
    y=y+.041*r*np.sin(x*10.-z*5.+wind)+.028*r*np.cos(y*6.-x*4.6+wind)
    return np.stack((x,y,z),axis=1)

def generate(seed,width=1.,thick=.016,count=3200,spacing=.0185,mode=0,depth=.057):
    rnd=np.random.default_rng(seed)
    phase=rnd.uniform(0,6.28)
    # Nutrient-rich, irregular spreading crown with a bare root below it.
    theta=rnd.uniform(-1.33,1.33,count)
    mag=np.sqrt(rnd.random(count))
    envelope=1.-.221*np.abs(theta)**1.9+.074*np.sin(3.*theta+phase)+.063*np.sin(8.*theta+phase*.861)+.023*np.cos(16.17*theta-phase)
    if mode==1:envelope=.852-.092*theta*theta+.119*np.sin(theta*7.66+phase)+.068*np.sin(theta*12.37+phase)
    if mode==2:envelope=.824-.248*theta**2+.148*np.sin(13.53*theta+phase)
    x=mag*width*envelope*np.sin(theta)
    y=mag*envelope*np.cos(theta)+.065
    if mode==1:
        z=rnd.uniform(-depth,depth,count)*(.48+.52*mag)*(.76+.24*np.cos(x*9.1))
    else:
        z=rnd.normal(0,depth,count)*(.396+.604*mag)
    good=(y>.089)&(mag>.117)
    nutrition=np.stack((x,y,z),axis=-1)[good]
    ds=spacing
    nodes=[[0.,0.,0.],[0.,.040,0.],[.0001,.071,0.]]
    parents=[-1,0,1]
    age=[0,1,2]
    for j in range(136):
        if len(nutrition)==0:break
        a=np.array(nodes);p=np.array(parents)
        tree=cKDTree(a)
        distance,near=tree.query(nutrition)
        live=distance>ds*(1.75 if mode==1 else 1.177 if mode==0 else 1.63)
        nutrition=nutrition[live]
        distance,near=distance[live],near[live]
        eligible=(distance<ds*(5.34 if j>8 else 12.7))&(near>0)
        sites=near[eligible]
        if len(sites)==0:break
        support=unit(nutrition[eligible]-a[sites])
        flow=np.zeros_like(a)
        np.add.at(flow,sites,support)
        parent=np.unique(sites)
        tangent=unit(a[parent]-a[p[parent]])
        force=unit(flow[parent])
        sol=rnd.normal(0,1,tangent.shape)*(.126 if mode==0 else .098)
        if mode==0:sol[:,2]*=.309
        # The branch has memory and a weak tendency to bend upward.
        direction=unit(force+.44*tangent+sol+np.array([0,.124 if mode!=2 else .51,0]))
        u=(direction*tangent).sum(1)
        new=a[parent]+direction*(ds*rnd.uniform(.89,1.11,len(parent)))[:,None]
        d,owner=tree.query(new)
        valid=(d>.68*ds)&(u>-.52)
        local=cKDTree(new)
        for i,k in sorted(local.query_pairs(ds*.622)):
            if valid[i]:valid[k]=False
        valid&=new[:,1]>.05
        if not np.any(valid):break
        kids=parent[valid]
        nodes.extend(new[valid].tolist())
        parents.extend(kids.tolist())
        age.extend([j+3]*len(kids))
    p=np.asarray(parents,dtype=np.int32)
    a=np.asarray(nodes)
    k=len(nodes)
    ends=np.bincount(p[1:],minlength=k)==0
    flow=ends.astype(float)
    rank=np.zeros(k,dtype=int)
    for i in reversed(range(1,k)):
        flow[p[i]]+=flow[i]+.006
        rank[p[i]]=max(rank[i]+1,rank[p[i]])
    r=thick*(flow/max(1.,flow[0]))**.46
    r+=.00087*(.6+.4*a[:,1])
    r[ends]*=.78
    # Short anastomoses between distant relatives give a mature sea fan
    # its net of irregular, nearly transparent windows.
    links=[]
    if mode!=1:
        pairs=cKDTree(a).query_pairs(1.82*ds,output_type='ndarray')
        pairs=pairs[(p[pairs[:,0]]!=pairs[:,1])&(p[pairs[:,1]]!=pairs[:,0])&(p[pairs[:,0]]!=p[pairs[:,1]])]
        used=set()
        for i,j in pairs[rnd.permutation(len(pairs))]:
            if i<7 or j<7 or min(rank[i],rank[j])>8:continue
            if (not ends[i] and not ends[j]) or i in used or j in used:continue
            if rnd.random()>(.69 if mode==0 else .207):continue
            if length(a[i]-a[j])<.69*ds:continue
            if p[p[i]]==p[p[j]] or p[p[p[i]]]==p[p[p[j]]]:continue
            links.append((i,j))
            used.add(i);used.add(j)
    a=deform(a,phase,.864 if mode!=1 else .39)
    a-=a[0]
    h=np.max(a[:,1])
    a/=h;r/=h
    print(seed,mode,len(a),'knots',ends.sum(),'terminal',len(links),'crosslinks','width/depth',np.round(np.ptp(a,axis=0),2))
    pos=np.rint(a*15800).astype('<i2')
    radii=np.rint(r*1.e6).astype('<u2')
    code=np.rec.fromarrays((pos[:,0],pos[:,1],pos[:,2],radii,p.astype('<i2'))).tobytes()
    assert len(code)==k*10 and k<32767
    record=struct.pack('<4H',k,len(links),mode,seed)+code+np.asarray(links,dtype='<u2').tobytes()
    return record

def build(dest):
    samples=[
        generate(2471,1.148,.0214,5721,.017,0,.006),
        generate(6327,1.316,.0247,4721,.019,0,.009),
        generate(1473,.906,.0186,3432,.0217,0,.011),
        generate(9441,.819,.0287,2703,.045,1,.343),
        generate(1479,1.114,.0242,3143,.0392,1,.269),
        generate(2134,1.382,.0283,3117,.0357,2,.031),
        generate(9871,.903,.0214,1786,.0332,2,.023)
    ]
    data=struct.pack('<2I',0x46414e53,len(samples))+b''.join(samples)
    packed=gzip.compress(data,compresslevel=9,mtime=0)
    Path(dest).write_bytes(packed)
    print('topology',len(data),'->',len(packed))
if __name__=='__main__':build(sys.argv[1])
