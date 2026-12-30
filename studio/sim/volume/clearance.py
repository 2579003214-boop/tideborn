"""Chebyshev bound. All directions wrap except height. Unit is a source voxel."""
import gzip
import numpy as np
from pathlib import Path
from scipy.ndimage import distance_transform_cdt
root=Path(__file__).parents[2]
water=np.frombuffer(gzip.open(root/'src/assets/waterContent.bin','rb').read()[32:],np.uint8)
water=water.reshape(96,256,256)
# One half of a source texel at the edge of the sampled voxel is
# deliberately excluded. Include all nonzero input texels.
mini=water.reshape(48,2,128,2,128,2).max(axis=(1,3,5))
dist=distance_transform_cdt(np.pad(mini==0,((0,0),(46,46),(46,46)),mode='wrap'))[:,46:-46,46:-46]
assert dist.max()<46
gap=np.maximum(0,2*(dist-1)).astype(np.uint8)
print(gap.shape,gap.mean(),gap.max())
(root/'src/assets/vacancy.bin').write_bytes(gzip.compress(gap.tobytes(),compresslevel=5,mtime=0))
