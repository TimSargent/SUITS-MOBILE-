import {raceCard as originalRaceCard,isMimicCard} from './new-races-v1109.mjs';
import {factionEmblem} from './faction-emblems-v1112.mjs';
export function raceCard(rank,action='',extra=''){
 return originalRaceCard(rank,action,extra).replace(/<i>[◈◇]<\/i>/,()=>'<i>'+factionEmblem(isMimicCard(rank)?'Mimics':'Crystalline')+'</i>');
}
