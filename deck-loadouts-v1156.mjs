// Account-scoped loadouts. Starter decks do not occupy saved slots.
export const DECK_LIMIT=10,ABILITY_LIMIT=5;
export const DECK_FACTIONS=['Diamonds','Verd','Afton Down','Boffin','Alien Collective','Crystalline'];
import {REACTIONS} from './combat-reactions-v1202.mjs';
const reactionIds=new Set(REACTIONS.map(a=>a.id));
const universal=[['zombify','Zombify',1],['illegal-upgrade','Illegal Upgrade',2],['boomerang','Boomerang',3],['warp-world','Warp World',6],['shield-breaker','Shield Breaker',6],['annex','Annex',7]];
const faction={
 Diamonds:[['retreat','Tactical Retreat',2],['shield','Fortification',3],['recall','Veteran Recall',4],['elite','Elite Forces',7],['iron','Iron Fortress',11]],
 Verd:[['mutation','Mutation',2],['growth','Rapid Growth',3],['overgrowth','Overgrowth',4],['predatory','Predatory Instinct',8],['apex','Apex Evolution',12],['symbiosis','Symbiosis',5,'solo-tables'],['parasitic-roots','Parasitic Roots',4,'solo'],['mass-extinction','Mass Extinction',15,'solo'],['undying-roots','Undying Roots',10,'solo']],
 'Afton Down':[['regen','Regeneration',2],['countermeasure','Countermeasure',3],['harmony','Collective Harmony',4],['restore','Restoration',8],['assassin','Assassin',11],['infiltration','Infiltration',7],['reckoning','Reckoning',6,'solo-tables'],['afton-straight-4','Four-card straight',5],['afton-straight-5','Five-card straight',10]],
 Boffin:[['surveil','Surveillance',1],['analysis','Data Analysis',3],['overclock','Overclock',4],['advanced','Advanced Recon',7],['systems-sabotage','Systems Sabotage (Recon add-on)',2],['singularity','Singularity',12]],
 'Alien Collective':[['swarm-ascendancy','Swarm Ascendancy',4],['synaptic-network','Synaptic Network',4,'tables']],
 Crystalline:[]
};
export function catalog(f){if(!DECK_FACTIONS.includes(f))return [];return [...faction[f].map(([id,name,cost,modes])=>({id,name,cost,modes:modes??'all',universal:false})),...universal.map(([id,name,cost])=>({id,name,cost,modes:'all',universal:true})),...REACTIONS.map(a=>({...a,modes:'solo',universal:true})),...(['Diamonds','Verd','Boffin'].includes(f)?[{id:'full-offensive',name:'Full Offensive',cost:8,modes:'all',universal:false}]:[])];}
const starterIds={Diamonds:['retreat','shield','recall','zombify','shield-breaker'],Verd:['mutation','growth','overgrowth','illegal-upgrade','boomerang'],'Afton Down':['regen','harmony','infiltration','zombify','warp-world'],Boffin:['surveil','analysis','overclock','zombify','shield-breaker'],'Alien Collective':['swarm-ascendancy','zombify','illegal-upgrade','boomerang','shield-breaker'],Crystalline:['zombify','illegal-upgrade','boomerang','warp-world','shield-breaker']};
// Existing XP price tiers and legacy unlock aliases are preserved. New beta abilities remain free.
const paid={
 Diamonds:['retreat','shield','recall','elite','iron','full-offensive'],
 Verd:['mutation','growth','overgrowth','predatory','apex','full-offensive'],
 'Afton Down':['regen','countermeasure','harmony','restore','assassin','full-offensive'],
 Boffin:['surveil','analysis','overclock','advanced','singularity','full-offensive']
};
const prices=[500,1000,2000,4000,7500,2000];
export function purchaseId(id){return id==='afton-straight-4'||id==='afton-straight-5'?'full-offensive':id}
export function xpPrice(f,id){const index=(paid[f]??[]).indexOf(purchaseId(id));return index<0?0:prices[index]}
export function deckOwns(profile,f,id){
 if(!catalog(f).some(a=>a.id===id))return false;
 if(!xpPrice(f,id)||profile?.founderCpPlaytest===true)return true;
 const ids=Array.isArray(profile?.unlocks?.[f])?profile.unlocks[f]:[];
 const key=purchaseId(id),alias=f==='Afton Down'?({countermeasure:'resource',assassin:'ascend'}[key]):null;
 return ids.includes(key)||ids.includes(id)||!!(alias&&ids.includes(alias));
}
export function entitledDeck(d,profile){return {...d,abilities:d.abilities.filter(id=>deckOwns(profile,d.faction,id)).slice(0,ABILITY_LIMIT)}}
export function starter(f,profile){if(!DECK_FACTIONS.includes(f))f='Diamonds';return {id:'starter:'+f,name:f+' Starter',faction:f,abilities:[...new Set([...starterIds[f],...catalog(f).map(a=>a.id)])].filter(id=>deckOwns(profile,f,id)).slice(0,ABILITY_LIMIT)};}
export function validateDeck(d){if(!d||typeof d.id!=='string'||!/^[-a-zA-Z0-9_]{1,64}$/.test(d.id)||typeof d.name!=='string'||!d.name.trim()||d.name.trim().length>32||!DECK_FACTIONS.includes(d.faction)||!Array.isArray(d.abilities)||d.abilities.length>ABILITY_LIMIT||new Set(d.abilities).size!==d.abilities.length)return null;const allowed=new Set(catalog(d.faction).map(a=>a.id));if(d.abilities.some(id=>!allowed.has(id)))return null;
 // Older live Warfare/Tables validators ignore soloAbilities and accept the
 // ordinary projected abilities below. Reject inconsistent sidecars safely.
 const candidate=d.soloAbilities;
 const validSidecar=Array.isArray(candidate)&&candidate.length<=ABILITY_LIMIT&&new Set(candidate).size===candidate.length&&candidate.every(id=>allowed.has(id))&&JSON.stringify(candidate.filter(id=>!reactionIds.has(id)))===JSON.stringify(d.abilities);
 const abilities=validSidecar?candidate:d.abilities;
 const cardSelections={};if(d.cardSelections!=null){if(typeof d.cardSelections!=='object'||Array.isArray(d.cardSelections))return null;const prefix=({'Diamonds':'DIA','Verd':'VERD','Afton Down':'AFTON','Boffin':'BOFFIN'})[d.faction];for(const [slot,id] of Object.entries(d.cardSelections)){if(!prefix||!/^(?:[1-9]|1[0-3])$/.test(slot)||id!==null&&(typeof id!=='string'||!new RegExp('^'+prefix+'-[0-9]{2}-[0-9]{5}-'+slot.padStart(2,'0')+'$').test(id)))return null;cardSelections[slot]=id}}return {id:d.id,name:d.name.trim(),faction:d.faction,abilities:[...abilities],...(Object.keys(cardSelections).length?{cardSelections}:{})};}
export function normalizeDecks(data){const decks=[],ids=new Set();for(const raw of Array.isArray(data?.decks)?data.decks:[]){const d=validateDeck(raw);if(d&&!ids.has(d.id)&&decks.length<DECK_LIMIT){decks.push(d);ids.add(d.id)}}const active=typeof data?.active==='string'&&(ids.has(data.active)||DECK_FACTIONS.some(f=>data.active==='starter:'+f))?data.active:'starter:Diamonds';return {decks,active};}
// New clients use five combined slots. Old competitive servers see only the
// ordinary abilities in the same custom deck, not a rejected deck or fallback.
export function storageDecks(data){
 const normalized=normalizeDecks(data);
 return {...normalized,decks:normalized.decks.map(d=>d.abilities.some(id=>reactionIds.has(id))?{...d,abilities:d.abilities.filter(id=>!reactionIds.has(id)),soloAbilities:[...d.abilities]}:d)};
}
export const allDecks=(data,profile)=>[...normalizeDecks(data).decks.map(d=>entitledDeck(d,profile)),...DECK_FACTIONS.map(f=>starter(f,profile))];
export function selectedDeck(data,faction=null,id=null,profile){const v=normalizeDecks(data),d=allDecks(v,profile).find(x=>x.id===(id??v.active));return d&&(!faction||d.faction===faction)?d:starter(faction??'Diamonds',profile);}
export function modeAbilities(d,mode){const supported=catalog(d.faction).filter(x=>x.modes==='all'||x.modes==='duel'&&mode!=='tables'||x.modes==='solo'&&mode==='solo'||x.modes==='solo-tables'&&mode!=='warfare'||x.modes==='tables'&&mode==='tables');return d.abilities.filter(id=>supported.some(a=>a.id===id));}
export function equipped(s,i,id){const list=s?.cfg?.deckAbilities?.[i];return !Array.isArray(list)||list.includes(id);}
export function deckId(){return globalThis.crypto?.randomUUID?.()??'deck-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);}
