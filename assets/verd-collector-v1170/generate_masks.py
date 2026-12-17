"""Generate CSS alpha masks from the approved, unchanged artwork files.
The white court has a neutral smoke spectrum and isolated material highlights;
the unique stone relic has material-only highlights and no rainbow on limestone.
"""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter
import numpy as np

out=Path(__file__).resolve().parent
def smooth(lo,hi,v):
 t=np.clip((v-lo)/(hi-lo),0,1);return t*t*(3-2*t)
def shape(w,h,pts):
 im=Image.new('L',(w,h));ImageDraw.Draw(im).polygon([(x*w,y*h) for x,y in pts],fill=255)
 return np.asarray(im.filter(ImageFilter.GaussianBlur(.6)),dtype=np.float32)/255
def save(tag,label,alpha):
 h,w=alpha.shape;rgba=np.full((h,w,4),255,dtype=np.uint8);rgba[:,:,3]=np.uint8(np.clip(alpha,0,1)*255+.5)
 Image.fromarray(rgba,'RGBA').save(out/f'{tag}-{label}.webp',lossless=True,method=6)
shapes={
 '11':[(.03,.47),(.17,.35),(.25,.23),(.34,.18),(.40,.065),(.55,.065),(.58,.19),(.66,.23),(.75,.24),(.81,.14),(.84,.14),(.84,.30),(.75,.36),(.64,.39),(.66,.57),(.63,.67),(.76,.79),(.63,.80),(.54,.72),(.48,.58),(.44,.59),(.39,.76),(.37,.80),(.25,.80),(.25,.72),(.30,.61),(.16,.66),(.06,.56)],
 '12':[(.03,.49),(.12,.41),(.23,.30),(.30,.12),(.39,.07),(.53,.05),(.62,.11),(.72,.20),(.79,.15),(.80,.075),(.85,.07),(.85,.79),(.70,.80),(.66,.79),(.49,.82),(.25,.82),(.15,.72),(.08,.65),(.03,.57)],
 '14':[(.02,.49),(.16,.46),(.17,.38),(.22,.37),(.23,.25),(.34,.20),(.51,.21),(.63,.22),(.74,.27),(.74,.38),(.83,.41),(.83,.46),(.98,.46),(.98,.51),(.83,.53),(.81,.62),(.85,.69),(.67,.78),(.51,.71),(.44,.66),(.15,.68),(.15,.56),(.07,.56),(.02,.54)]
}
for tag in ('11','12','14'):
 im=Image.open(out/f'{tag}.webp').convert('RGB');rgb=np.asarray(im,dtype=np.float32);h,w=rgb.shape[:2]
 y,x=np.mgrid[0:h,0:w].astype(np.float32);x/=w-1;y/=h-1
 r,g,b=np.moveaxis(rgb,-1,0);lum=.2126*r+.7152*g+.0722*b;chroma=rgb.max(axis=2)-rgb.min(axis=2)
 center=smooth(.025,.095,x)*smooth(.985,.93,x)*smooth(.07,.13,y)*smooth(.88 if tag=='14' else .70,.72 if tag=='14' else .57,y)
 excl=(1-smooth(.19,.13,x)*smooth(.205,.16,y))*(1-smooth(.78,.85,x)*smooth(.09,.03,y))
 smoke=center*excl*smooth(239,167,lum)*smooth(50,100,lum)*smooth(35,8,chroma)
 figure=shape(w,h,shapes[tag]);name=shape(w,h,[(.24,.79),(.76,.79),(.76,.895),(.24,.895)]) if tag!='14' else np.zeros_like(figure)
 horn=shape(w,h,[(.025,.88),(.17,.88),(.21,.92),(.16,.955),(.025,.955)])
 gold=np.maximum(figure,horn)*smooth(32,73,g-b)*smooth(47,90,r-b)*smooth(4,24,r-g)*smooth(82,165,r)
 copper=np.maximum(figure,name)*smooth(30,65,r-g)*smooth(40,85,r-b)*smooth(76,158,r)
 green=figure*smooth(4,35,g-r)*smooth(12,50,g-b)*smooth(30,105,g)
 save(tag,'smoke',smoke);save(tag,'shine',np.maximum.reduce([gold,copper,green*.75]))
# Precisely targeted engraved materials from the approved Joshua animation.
im=Image.open(out/'13-relic.webp').convert('RGB');rgb=np.asarray(im,dtype=np.float32);h,w=rgb.shape[:2];r,g,b=np.moveaxis(rgb,-1,0)
regions=[
('c',[(365,206),(468,185),(581,176),(698,217),(693,255),(587,223),(469,217),(366,260)]),
('g',[(414,242),(465,242),(534,257),(560,248),(573,292),(568,330),(550,358),(433,371),(435,324)]),
('g',[(426,475),(553,475),(585,507),(593,585),(586,635),(435,638),(401,549)]),
('g',[(389,635),(520,626),(555,644),(519,684),(478,704),(414,713),(367,734),(353,713),(395,693),(469,666)]),
('g',[(355,735),(465,763),(589,753),(649,733),(658,799),(601,817),(473,837),(350,813)]),
('g',[(257,884),(324,902),(305,925),(291,969),(279,994),(326,1022),(323,1048),(211,1046),(205,1015),(222,970)]),
('g',[(640,896),(702,878),(717,917),(699,925),(721,956),(741,986),(805,1004),(817,1041),(674,1046),(670,1007)]),
('g',[(48,1337),(80,1319),(124,1329),(152,1309),(165,1303),(191,1312),(205,1339),(185,1379),(140,1395),(106,1372),(48,1382)]),
('c',[(801,898),(835,892),(844,991),(824,1035),(800,1019)]),
('c',[(286,1127),(727,1129),(761,1199),(744,1287),(276,1302)]),
('v',[(697,235),(780,228),(857,290),(909,380),(948,518),(916,680),(879,804),(834,878),(814,880),(849,725),(828,640),(808,524),(758,417),(706,347)]),
('s',[(68,1040),(159,993),(211,1027),(289,1060),(415,992),(493,943),(531,949),(571,936),(670,1003),(703,1031),(798,1036),(895,995),(976,1029),(987,1101),(938,1136),(67,1144)])]
channels={'g':smooth(48,78,g-b)*smooth(75,120,r-b),'c':smooth(35,63,r-g)*smooth(65,120,r-b),'v':smooth(-4,18,g-r*.87)*smooth(19,53,g-b),'s':smooth(-38,-11,b-r)*smooth(164,119,np.maximum.reduce([r,g,b]))}
mask=np.zeros((h,w),dtype=np.float32)
for typ,pts in regions:
 mask=np.maximum(mask,shape(w,h,[(x/1049,y/1500) for x,y in pts])*channels[typ])
save('13-relic','shine',mask)
