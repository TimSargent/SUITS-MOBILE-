// Collection-only catalogue views. These are never issued, equipped as serialized
// cards, counted in inventory, or passed to the Trading Table.
import {DIAMOND_RANKS,ALIEN_COLLECTIBLE_RANKS,rankForCard,isAlienCollectible,collectibleIdentity,collectibleFinish,humanCard} from './diamonds-collector-v1165.mjs?v=1201';
import {alienCard} from './battle-cards-v1150.mjs?v=1201';
import {raceCard} from './crystalline-cards-v1191.mjs?v=1201';
import {CRYSTAL_DECK,specialValue} from './new-races-v1109.mjs';

const humanName=r=>({14:'Ace',11:'Jack',12:'Queen',13:'King'}[r]||String(r));
const humanPoints=r=>r===14?11:Math.min(r,10);
const alienUnits=Object.freeze({106:'Drone',108:'Demon',103:'Queen'});
const alienPoints={106:6,108:8,103:3};
// The older deck uses these exact counts; a regression test checks the live engine.
export const BASE_DECKS=Object.freeze({
 Boffin:DIAMOND_RANKS,
 ...ALIEN_COLLECTIBLE_RANKS,
});
export const humanRank=c=>c.card_position===1?14:c.card_position;
export const rankName=humanName;
export const rankKey=(f,r)=>f==='Alien Collective'?'unit:'+r:f==='Crystalline'?'crystal:'+specialValue(r):String(r);
export const cardName=(f,r)=>f==='Alien Collective'?alienUnits[r]:f==='Crystalline'?String(specialValue(r)):humanName(r);
export const cardPoints=(f,r)=>f==='Alien Collective'?alienPoints[r]:f==='Crystalline'?specialValue(r):humanPoints(r);
export function serializedCardMarkup(rank,faction,action='',extra='',card=null){
 if(!isAlienCollectible(faction))return humanCard(rank,faction,action,extra,card);
 if(faction==='Alien Collective')return alienCard(rank,action,extra+' base-deck-card',card);
 const id=card?.owner_user_id&&card.faction===faction?collectibleIdentity(rank,card):null;
 let markup=raceCard(rank,action,extra+' base-deck-card',null,id);
 if(!id||!markup)return markup;
 return markup.replace(' aria-label=', ' data-collector-faction="'+faction+'" data-collector-id="'+id.cardId+'" data-deck-serial="'+id.serial+'" aria-label=')
;
}
export function collectionRows(ownedCards){
 const owned=[];
 for(const c of ownedCards||[]){
  const rank=rankForCard(c),id=collectibleIdentity(rank,c);
  if(!id||!c.owner_user_id)continue;
  owned.push({kind:'owned',faction:c.faction,rank,rankKey:rankKey(c.faction,rank),name:cardName(c.faction,rank),points:cardPoints(c.faction,rank),position:Number(id.position),finish:collectibleFinish(rank,c),edition:String(c.edition),id:id.cardId,card:c});
 }
 const serialized=new Set(owned.map(r=>r.faction));
 const previews=Object.entries(BASE_DECKS).flatMap(([faction,ranks])=>serialized.has(faction)?[]:ranks.map((rank,index)=>({
  kind:'base',faction,rank,position:index+1,rankKey:faction==='Boffin'?String(rank):faction==='Alien Collective'?'unit:'+rank:'crystal:'+specialValue(rank),
  name:faction==='Boffin'?humanName(rank):faction==='Alien Collective'?alienUnits[rank]:String(specialValue(rank)),
  points:faction==='Boffin'?humanPoints(rank):faction==='Alien Collective'?alienPoints[rank]:specialValue(rank),
  finish:'standard',edition:'base',
 })));
 return [...owned,...previews];
}
export function collectionOptions(rows){
 const factions=[...new Set(rows.map(r=>r.faction))].sort().map(f=>[f,f]);
 const ranks=DIAMOND_RANKS.map(r=>[String(r),humanName(r)]);
 for(const rank of [106,108,103])if(rows.some(r=>r.rankKey==='unit:'+rank))ranks.push(['unit:'+rank,'Alien '+alienUnits[rank]]);
 for(const v of [...new Set(rows.filter(r=>r.rankKey.startsWith('crystal:')).map(r=>r.points))].sort((a,b)=>a-b))ranks.push(['crystal:'+v,'Crystalline '+v]);
 const editions=[...new Set(rows.filter(r=>r.kind==='owned').map(r=>r.edition))].sort().map(n=>[n,n.padStart(2,'0')]);
 if(rows.some(r=>r.kind==='base'))editions.push(['base','Unserialized base decks']);
 return {factions,ranks,editions};
}
export function filterCollectionRows(rows,{faction='',finish='',rank='',edition='',sort='rank',search=''}={}){
 const query=search.trim().toUpperCase();
 const selected=rows.filter(r=>(!faction||r.faction===faction)&&(!finish||r.finish===finish)&&(!rank||r.rankKey===rank)&&(!edition||r.edition===edition)&&(!query||(r.kind==='owned'&&r.id.includes(query))));
 const compare=(a,b)=>a.faction.localeCompare(b.faction)||a.position-b.position||(a.card?.serial??0)-(b.card?.serial??0);
 const ownedFirst=(a,b)=>Number(a.kind==='base')-Number(b.kind==='base');
 return selected.sort((a,b)=>sort==='rarity'?Number(b.finish==='foil')-Number(a.finish==='foil')||ownedFirst(a,b)||compare(a,b):sort==='serial'?ownedFirst(a,b)||(a.card?.serial??0)-(b.card?.serial??0)||compare(a,b):sort==='new'?ownedFirst(a,b)||(new Date(b.card?.awarded_at||0)-new Date(a.card?.awarded_at||0))||compare(a,b):compare(a,b));
}
export function collectionCardMarkup(row){
 if(row.kind==='owned')return serializedCardMarkup(row.rank,row.faction,'inspect:'+row.rank,'',row.card);
 // A local preview action and temporary position are not a collector identity.
 const action='preview:'+row.position,extra='base-deck-card';
 return row.faction==='Alien Collective'?alienCard(row.rank,action,extra):row.faction==='Crystalline'?raceCard(row.rank,action,extra,row.position):humanCard(row.rank,row.faction,action,extra,null);
}

// Public artwork catalogue: distinct printed designs, never physical inventory.
// Keep every owned slot untouched, including repeated alien units and transfers.
export const PUBLIC_COLLECTION_FACTIONS=Object.freeze(['Diamonds','Verd','Afton Down','Boffin','Alien Collective','Crystalline']);
export function publicCatalogRows(){
 return PUBLIC_COLLECTION_FACTIONS.flatMap(faction=>{
  const ranks=ALIEN_COLLECTIBLE_RANKS[faction]||DIAMOND_RANKS;
  const seen=new Set();
  return ranks.flatMap((rank,index)=>{
   const key=rankKey(faction,rank);if(seen.has(key))return [];seen.add(key);
   return [{kind:'base',faction,rank,position:index+1,rankKey:key,name:cardName(faction,rank),points:cardPoints(faction,rank),finish:'standard',edition:'base'}];
  });
 });
}
export function collectionViewRows(cards,view){
 return view==='catalog'?publicCatalogRows():collectionRows(cards).filter(r=>r.kind==='owned');
}
