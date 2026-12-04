#!/usr/bin/env python3
# Source outlines for the original SUITS Stencil font.
# Run from the project root: python3 tools/build-suits-stencil.py
# Build dependencies: fonttools and shapely. No runtime dependencies.
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.pens.basePen import BasePen
from fontTools.svgLib.path import parse_path
from shapely.geometry import LineString
from shapely.geometry.polygon import orient
from shapely.ops import unary_union
P={
'A':(34,'M2 29 L17 3 L32 29 H16'), 'B':(33,'M3 3 H23 Q30 3 30 9 T23 16 H5 M8 16H24 Q31 16 31 22.5 T24 29 H3'),
'C':(34,'M31 3H11 Q3 3 3 11 V21 Q3 29 11 29 H31'),
'D':(34,'M3 3H20 Q31 3 31 13V19Q31 29 20 29H3'),
'E':(31,'M28 3H3V16H24 M3 29H29'),
'F':(30,'M4 29V24 M4 16V3H27 M4 15H21'),
'G':(34,'M30 3H11 Q3 3 3 11V21Q3 29 11 29H30V16H20'),
'H':(32,'M3 3V29 M29 3V29 M11 16H29'),
'I':(7,'M3.5 3V29'), 'J':(29,'M26 3V6 M26 11V22 Q26 29 18 29H3'),
'K':(31,'M3 3V23 M28 3L10 16L28 29'),
'L':(27,'M3 3V20 M3 29H24'),
'M':(38,'M3 29V4L19 19L35 4V22 M35 29V28'),
'N':(34,'M3 3L31 29V3 M3 24V29'),
'O':(34,'M3 13V11Q3 3 11 3H23Q31 3 31 11V13 M31 19V21Q31 29 23 29H11Q3 29 3 21V19'),
'P':(33,'M3 3H23Q30 3 30 9T23 16H3V29'),
'Q':(34,'M3 13V11Q3 3 11 3H23Q31 3 31 11V13 M31 19V21Q31 29 23 29H11Q3 29 3 21V19 M22 24L32 31'),
'R':(33,'M3 20V3H23Q30 3 30 9T23 16H14 M19 16L30 29'),
'S':(33,'M30 3H10Q3 3 3 9.5T10 16H17 M22 16H24Q30 16 30 22.5T24 29H3'),
'T':(34,'M3 3H31 M17 12V29'),
'U':(34,'M3 3V21Q3 29 11 29H23Q31 29 31 21V11 M31 3V5'),
'V':(34,'M3 3L17 29 M21 21L31 3'),
'W':(44,'M3 3L15 29L27 3 M21 17L27 29L39 3'),
'X':(34,'M3 3L31 29 M31 3L20 13 M14 19L3 29'),
'Y':(34,'M3 3L17 17L31 3 M17 17V29'),
'Z':(32,'M3 3H5 M29 3L3 29H29'),
'0':(34,'M3 11Q3 3 11 3H23Q31 3 31 11V21Q31 29 23 29H11Q3 29 3 21Z'),
'1':(16,'M7 3V29'),
'2':(33,'M7 3H23Q30 3 30 9T23 15.5H11Q3 15.5 3 23.5V29H30'),
'3':(33,'M4 3H23Q30 3 30 9.5T23 16H10 M23 16Q30 16 30 22.5T23 29H3'),
'4':(34,'M24 3L3 21H31V13'),
'5':(33,'M25 3H4V13H22Q30 13 30 21T22 29H3'),
'6':(33,'M3 3V21Q3 29 11 29H22Q30 29 30 21T22 13H3'),
'7':(34,'M3 3H31L9 29'),
'8':(33,'M10 16Q3 16 3 9.5T10 3H23Q30 3 30 9.5T23 16H10Q3 16 3 22.5T10 29H23Q30 29 30 22.5T23 16'),
'9':(33,'M30 29V11Q30 3 22 3H11Q3 3 3 11T11 19H30'),
'.':(8,'M4 28V29'), ':':(8,'M4 10V11 M4 24V25'),
',':(9,'M5 27L3 33'), '-':(16,'M2 16H14'), '–':(22,'M2 16H20'),
'—':(30,'M2 16H28'), '·':(10,'M5 16V17'), '…':(24,'M4 28V29 M12 28V29 M20 28V29'),
'/':(22,'M3 30L19 2'), '+':(23,'M3 16H20 M11.5 7.5V24.5'),
'!':(8,'M4 3V20 M4 28V29'), '?':(25,'M3 6Q3 3 8 3H16Q22 3 22 9T16 15Q12 15 12 22 M12 28V29'),
'(': (12,'M9 2L3 10V22L9 30'), ')':(12,'M3 2L9 10V22L3 30'),
"’":(8,'M5 3L3 8'), "'":(8,'M5 3L3 8'), '%':(28,'M4 29L24 3 M3 6V8 M25 24V26'),
'›':(12,'M3 8L9 16L3 24'), ' ': (11,'')
}
class Flatten(BasePen):
 def __init__(self): super().__init__(None); self.lines=[]; self.points=[]
 def _moveTo(self,p):
  self._endPath();self.points=[p]
 def _lineTo(self,p): self.points.append(p)
 def _qCurveToOne(self,p1,p2):
  p0=self.points[-1]
  for i in range(1,13):
   t=i/12;u=1-t
   self.points.append(tuple(u*u*a+2*u*t*b+t*t*c for a,b,c in zip(p0,p1,p2)))
 def _curveToOne(self,p1,p2,p3):
  p0=self.points[-1]
  for i in range(1,13):
   t=i/12;u=1-t
   self.points.append(tuple(u**3*a+3*u*u*t*b+3*u*t*t*c+t**3*d for a,b,c,d in zip(p0,p1,p2,p3)))
 def _endPath(self):
  if len(self.points)>1:self.lines.append(self.points)
  self.points=[]
 def _closePath(self):
  if self.points:self.points.append(self.points[0])
  self._endPath()
def make():
 glyphs={'.notdef':TTGlyphPen(None).glyph()};metrics={'.notdef':(550,0)};cmap={}
 for char,(width,stroke) in P.items():
  name='uni%04X'%ord(char)
  p=TTGlyphPen(None)
  ls=Flatten()
  if stroke:
   parse_path(stroke,ls);ls._endPath()
   areas=unary_union([LineString(line).buffer(1.9,cap_style=3,join_style=2) for line in ls.lines])
   for poly in areas.geoms if areas.geom_type=='MultiPolygon' else [areas]:
    poly=orient(poly,sign=1.0)
    for ring in [poly.exterior,*poly.interiors]:
     points=[(int(round((x+1)*18.5)),int(round((31-y)*23))) for x,y in list(ring.coords)[:-1]]
     p.moveTo(points[0])
     for xy in points[1:]:p.lineTo(xy)
     p.closePath()
  g=p.glyph();glyphs[name]=g
  cmap[ord(char)]=name
  if char.isupper():cmap[ord(char.lower())]=name
  metrics[name]=(int(round((width+5)*18.5)),0 if not stroke else g.xMin if hasattr(g,'xMin') else int(min(q[0] for q in g.coordinates)))
 f=FontBuilder(1000,isTTF=True)
 f.setupGlyphOrder(list(glyphs))
 f.setupCharacterMap(cmap)
 f.setupGlyf(glyphs)
 f.setupHorizontalMetrics(metrics)
 f.setupHorizontalHeader(ascent=840,descent=-160)
 f.setupNameTable(dict(familyName='Suits Stencil Study',styleName='Regular',uniqueFontIdentifier='SuitsStencilStudy-Preview',fullName='Suits Stencil Study',psName='SuitsStencilStudy'))
 f.setupOS2(sTypoAscender=840,sTypoDescender=-160,usWinAscent=870,usWinDescent=180,sCapHeight=670,sxHeight=670)
 f.setupPost()
 f.save('suits-stencil-v1032.ttf')
if __name__=='__main__':make()
