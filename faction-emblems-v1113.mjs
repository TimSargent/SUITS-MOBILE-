// Approved REV 03 faction emblems. Human card suits remain unchanged.
const human=Object.freeze({'Diamonds':'♦','Verd':'♣','Afton Down':'♥','Boffin':'♠'});
const paths=Object.freeze({"Alien Collective":"M12 3 22 21 2 21Z","Predator":"M3 3H21V11C21 16 17 20 12 23 7 20 3 16 3 11Z","Mimics":"M3 3H21L3 21H21Z","Crystalline":"M12 1 20 8 17 19 12 23 7 19 4 8Z M12 1V23 M4 8 12 13 20 8"});
export function factionEmblem(f){
 if(f==='Gladiators'||f==='The Vanguards'||f==='Vanguards')f='Predator';
 if(Object.hasOwn(human,f))return human[f];
 if(!Object.hasOwn(paths,f))return '';
 return '<svg class="faction-emblem" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round" stroke-linecap="round"><path d="'+paths[f]+'"/></svg>';
}
export const collectiveBadge=()=>'<span class="collective-badge">'+factionEmblem('Alien Collective')+'</span>';
