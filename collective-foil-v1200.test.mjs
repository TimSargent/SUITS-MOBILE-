import test from 'node:test';
import assert from 'node:assert/strict';
import {createCollectiveFoilPainter} from './collective-foil-v1200.mjs';
test('Demon foil moves across actual red sigils and metal while leaving black border unchanged',()=>{
 const w=432,h=648,src=new Uint8ClampedArray(w*h*4);
 for(let i=3;i<src.length;i+=4)src[i]=255;
 const pixel=(x,y)=>4*(y*w+x);
 for(let y=274;y<282;y++)for(let x=85;x<155;x++)src.set([174,24,26,255],pixel(x,y));
 for(let y=310;y<390;y++)for(let x=174;x<252;x++)src.set([25,150,164,255],pixel(x,y));
 const paint=createCollectiveFoilPainter('demon',w,h,src);
 const a=paint(-.75,.25).slice(),b=paint(.75,-.25).slice();
 assert.deepEqual(Array.from(a.slice(0,4)),[0,0,0,255]);assert.deepEqual(Array.from(b.slice(0,4)),[0,0,0,255]);
 assert.ok(a.slice(pixel(85,274),pixel(155,282)).some((v,i)=>v!==b[pixel(85,274)+i]));
 const metal=pixel(174,320);assert.ok(a.slice(metal,metal+78*4).some((v,i)=>v!==b[metal+i]));
});
