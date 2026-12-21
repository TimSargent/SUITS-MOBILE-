// SUITS physical print standard. One layout for every faction and finish.
// Cosmetic markup only: ownership metadata is supplied by the verified caller.
import {factionEmblem} from './faction-emblems-v1113.mjs';
const names=Object.freeze({'Diamonds':'DIA','Verd':'VERD','Afton Down':'AFTON DOWN','Boffin':'BOFFIN','Alien Collective':'COLLECTIVE','Crystalline':'CRYSTALLINE'});
const e=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function printCorners(value,faction){
 const inner='<span class="suits-print-value">'+e(value)+'</span><span class="suits-print-symbol">'+factionEmblem(faction)+'</span>';
 return ['top','bottom'].map(side=>'<span class="suits-print-corner suits-print-'+side+'">'+inner+'</span>').join('');
}
export function printFrame({value,faction,id=null,position=null,legacy='none',foil=false,exclusive=false,series=null}){
 const theme=faction==='Alien Collective'?'black':faction==='Diamonds'||faction==='Afton Down'?'red':faction==='Crystalline'?'crystal':'ink';
 const template=names[faction];if(!template)return '';
 const alias=faction==='Alien Collective'?'collective-serial':faction==='Crystalline'?'alien-collector-serial':'collector-serial';
 const p=id?.position??(Number.isInteger(position)&&position>=1&&position<=13?String(position).padStart(2,'0'):null);
 const stamp=id||series;
 const serial=stamp?'<span class="suits-print-serial '+alias+'"><b>'+e(stamp.edition)+'</b> / Nº '+e(stamp.serial)+'</span>':'';
 // Baked typography is covered without changing the original assets. The
 // special hand-carved relic footer is kept as art, including the 1 OF 1.
 const masks=legacy==='none'?'': '<span class="suits-print-mask suits-print-mask-top"></span><span class="suits-print-mask suits-print-mask-bottom"></span>'+
 (legacy==='relic'||legacy==='exclusive'?'<span class="suits-print-mask suits-print-mask-serial"></span>':
 legacy==='plain'?'':'<span class="suits-print-mask suits-print-mask-crown"></span><span class="suits-print-mask suits-print-mask-footer"></span>');
 const footer=legacy==='relic'||legacy==='exclusive'?'':'<span class="suits-print-footer">'+(faction==='Alien Collective'&&!stamp?'':'<span class="suits-print-crown'+(exclusive?' suits-print-shofar verd-shofar':'')+'"></span>')+'<span class="suits-print-brand">SUITS</span><span class="suits-print-faction">'+template+'</span>'+(p?'<span class="suits-print-position">'+p+'/13</span>':'')+'</span>';
 return '<span class="suits-print-frame suits-print-'+theme+' suits-print-legacy-'+legacy+(String(value).length>1?' suits-print-double':'')+(foil?' suits-print-foil':'')+'" aria-hidden="true">'+masks+printCorners(value,faction)+serial+footer+'</span>';
}
