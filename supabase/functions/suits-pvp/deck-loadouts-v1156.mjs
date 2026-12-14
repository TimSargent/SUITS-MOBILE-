// Account-scoped loadouts. Starter decks do not occupy saved slots.
export const DECK_LIMIT=10,ABILITY_LIMIT=5;
export const DECK_FACTIONS=['Diamonds','Verd','Afton Down','Boffin','Alien Collective','Crystalline'];
const universal=[['zombify','Zombify',1],['illegal-upgrade','Illegal Upgrade',2],['boomerang','Boomerang',3],['warp-world','Warp World',6],['shield-breaker','Shield Breaker',6],['annex','Annex',7]];
const faction={
 Diamonds:[['retreat','Tactical Retreat',2],['shield','Fortification',3],['recall','Veteran Recall',4],['elite','Elite Forces',7],['iron','Iron Fortress',11]],
 Verd:[['mutation','Mutation',2],['growth','Rapid Growth',3],['overgrowth','Overgrowth',4],['predatory','Predatory Instinct',8],['apex','Apex Evolution',12],['symbiosis','Symbiosis',5,'solo-tables'],['parasitic-roots','Parasitic Roots',4,'solo'],['mass-extinction','Mass Extinction',15,'solo'],['undying-roots','Undying Roots',10,'solo']],
 'Afton Down':[['regen','Regeneration',2],['countermeasure','Countermeasure',3,'duel'],['harmony','Collective Harmony',4],['restore','Restoration',8],['assassin','Assassin',11],['infiltration','Infiltration',7],['reckoning','Reckoning',6,'solo-tables'],['afton-straight-4','Four-card straight',5],['afton-straight-5','Five-card straight',10]],
 Boffin:[['surveil','Surveillance',1],['analysis','Data Analysis',3],['overclock','Overclock',4],['advanced','Advanced Recon',7],['systems-sabotage','Systems Sabotage (Recon add-on)',2],['singularity','Singularity',12]],
 'Alien Collective':[['swarm-ascendancy','Swarm Ascendancy',4],['synaptic-network','Synaptic Network',4,'tables']],
 Crystalline:[]
};
export function catalog(f){if(!DECK_FACTIONS.includes(f)||f==='Crystalline')return [];return [...faction[f].map(([id,name,cost,modes])=>({id,name,cost,modes:modes??'all',universal:false})),...universal.map(([id,name,cost])=>({id,name,cost,modes:'all',universal:true})),...(['Diamonds','Verd','Boffin'].includes(f)?[{id:'full-offensive',name:'Full Offensive',cost:8,modes:'duel',universal:false}]:[])];}
const starterIds={Diamonds:['retreat','shield','recall','zombify','shield-breaker'],Verd:['mutation','growth','overgrowth','illegal-upgrade','boomerang'],'Afton Down':['regen','harmony','infiltration','zombify','warp-world'],Boffin:['surveil','analysis','overclock','zombify','shield-breaker'],'Alien Collective':['swarm-ascendancy','zombify','illegal-upgrade','boomerang','shield-breaker'],Crystalline:[]};
export function starter(f){if(!DECK_FACTIONS.includes(f))f='Diamonds';return {id:'starter:'+f,name:f+' Starter',faction:f,abilities:[...starterIds[f]]};}
export function validateDeck(d){if(!d||typeof d.id!=='string'||!/^[-a-zA-Z0-9_]{1,64}$/.test(d.id)||typeof d.name!=='string'||!d.name.trim()||d.name.trim().length>32||!DECK_FACTIONS.includes(d.faction)||!Array.isArray(d.abilities)||d.abilities.length>ABILITY_LIMIT||new Set(d.abilities).size!==d.abilities.length)return null;const allowed=new Set(catalog(d.faction).map(a=>a.id));if(d.abilities.some(id=>!allowed.has(id)))return null;return {id:d.id,name:d.name.trim(),faction:d.faction,abilities:[...d.abilities]};}
export function normalizeDecks(data){const decks=[],ids=new Set();for(const raw of Array.isArray(data?.decks)?data.decks:[]){const d=validateDeck(raw);if(d&&!ids.has(d.id)&&decks.length<DECK_LIMIT){decks.push(d);ids.add(d.id)}}const active=typeof data?.active==='string'&&(ids.has(data.active)||DECK_FACTIONS.some(f=>data.active==='starter:'+f))?data.active:'starter:Diamonds';return {decks,active};}
export const allDecks=data=>[...normalizeDecks(data).decks,...DECK_FACTIONS.map(starter)];
export function selectedDeck(data,faction=null,id=null){const v=normalizeDecks(data),d=allDecks(v).find(x=>x.id===(id??v.active));return d&&(!faction||d.faction===faction)?d:starter(faction??'Diamonds');}
export function modeAbilities(d,mode){const supported=catalog(d.faction).filter(x=>x.modes==='all'||x.modes==='duel'&&mode!=='tables'||x.modes==='solo'&&mode==='solo'||x.modes==='solo-tables'&&mode!=='warfare'||x.modes==='tables'&&mode==='tables');return d.abilities.filter(id=>supported.some(a=>a.id===id));}
export function equipped(s,i,id){const list=s?.cfg?.deckAbilities?.[i];return !Array.isArray(list)||list.includes(id);}
export function deckId(){return globalThis.crypto?.randomUUID?.()??'deck-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);}
