"""Generate alpha-only CSS effect masks from the existing approved card artwork.
The source images are never changed. Mask seams keep typography, corners and card stock matte.
"""
from pathlib import Path
from PIL import Image
import numpy as np

out = Path(__file__).resolve().parent
source = out.parent / 'diamonds-collector-v1165'

def smooth(lo,hi,v):
    t=np.clip((v-lo)/(hi-lo),0,1)
    return t*t*(3-2*t)

for rank in (11,12,13,14):
    rgb=np.asarray(Image.open(source/f'{rank}.webp').convert('RGB'),dtype=np.float32)
    h,w=rgb.shape[:2]
    y,x=np.mgrid[0:h,0:w].astype(np.float32)
    y/=h-1;x/=w-1
    r,g,b=np.moveaxis(rgb,-1,0)
    luma=.2126*r+.7152*g+.0722*b
    chroma=rgb.max(axis=2)-rgb.min(axis=2)
    # Central artwork only. Keep most of the margin matte, especially the rank and footer.
    center=smooth(.035,.10,x)*smooth(.99,.93,x)*smooth(.068,.135,y)*smooth(.948,.915,y)
    exclusion=(1-smooth(.17,.125,x)*smooth(.205,.175,y))*(1-smooth(.80,.855,x)*smooth(.735,.80,y))*(1-smooth(.22,.15,x)*smooth(.865,.90,y))
    # The atmospheric grayscale diamonds carry the broad iridescence.
    smoke=center*exclusion*smooth(235,157,luma)*smooth(42,89,luma)*smooth(36,9,chroma)
    # Reflective ruby/gold and metallic highlights, not flat red suit typography or white paper.
    warm=smooth(15,49,r-b)*smooth(84,153,r)*smooth(2,20,r-g)
    metal=smooth(55,145,luma)*smooth(238,187,luma)*smooth(12,45,r-b)
    # Mask opacity varies with specular intensity for subtle, not uniformly painted, highlights.
    shine=center*exclusion*np.maximum(warm*.77,metal*.93)
    for label,alpha in [('smoke',smoke),('shine',shine)]:
        mask=np.zeros((h,w,4),dtype=np.uint8)
        mask[:,:,:3]=255
        mask[:,:,3]=np.uint8(np.clip(alpha,0,1)*255+.5)
        Image.fromarray(mask,'RGBA').save(out/f'{rank}-{label}.webp',lossless=True,method=6)
