// One physical print layout, independent of the artwork and combat card size.
// Only a verified collector identity may supply an edition or serial.
import {factionEmblem} from './faction-emblems-v1113.mjs';
const names=Object.freeze({'Diamonds':'DIA','Verd':'VERD','Afton Down':'AFTON DOWN','Boffin':'BOFFIN','Alien Collective':'COLLECTIVE','Crystalline':'CRYSTALLINE'});
const label=r=>({14:'A',11:'J',12:'Q',13:'K'}[r]||String(r));
export function printIndex(rank,faction,side){
 const human=!['Alien Collective','Crystalline'].includes(faction);
 const value=human?label(rank):String(rank);
 return '<span class="suits-print-index suits-print-'+side+'"><span class="suits-print-value">'+value+'</span><span class="suits-print-pip">'+factionEmblem(faction)+'</span></span>';
}
export function printSerial(id){
 return id?'<span class="collector-serial"><b>'+id.edition+'</b> / Nº '+id.serial+'</span>':'';
}
export function printFooter(faction,id,position=null,relic=false){
 const slot=id?.position??(Number.isInteger(position)&&position>=1&&position<=13?String(position).padStart(2,'0'):null);
 return '<span class="suits-print-footer">'+(id?'<span class="suits-print-edition'+(relic?' suits-print-shofar verd-shofar':'')+'"></span>':'')+'<span class="suits-print-brand">SUITS</span><span class="suits-print-faction">'+names[faction]+'</span>'+(slot?'<span class="suits-print-position">'+slot+'/13</span>':'')+'</span>';
}
export function printOverlay(rank,faction,id=null,{position=null,relic=false,stone=false,baked=true}={}){
 if(!Object.hasOwn(names,faction))return '';
 const variant=faction==='Alien Collective'?' collective':relic?' relic':' paper';
 const colour=['Diamonds','Afton Down'].includes(faction)?' red':faction==='Crystalline'?' crystal':'';
 return '<span class="suits-print-layer'+variant+colour+(stone?' stone':'')+(baked?' baked':'')+'" aria-hidden="true">'+
 '<span class="suits-print-mask suits-print-mask-top"></span><span class="suits-print-mask suits-print-mask-bottom"></span><span class="suits-print-mask suits-print-mask-footer"></span>'+
 (relic?'<span class="suits-print-mask suits-print-mask-serial"></span>':'')+
 printIndex(rank,faction,'top')+printIndex(rank,faction,'bottom')+printSerial(id)+printFooter(faction,id,position,relic)+'</span>';
}
