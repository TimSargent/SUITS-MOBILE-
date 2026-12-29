import {physicalCoordinates,printed} from '../suits-pvp/universal-abilities-v1155.mjs';
const factions=['Diamonds','Verd','Afton Down','Boffin','Alien Collective','Predator','Mimics','Crystalline'];
const modes=['career','competitive','practice','social','ranked'];
const kinds=new Set(['match-start','engagement-start','draw','purchase','save-cp','prepare','ready','deploy','infiltration','extra-play','tactic','resolve','cancel-ability','remove-card','round-income','match-end','debrief-open','debrief-continue','background','foreground']);
export const uuid=value=>typeof value==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
export const build=value=>typeof value==='string'&&/^\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(value)?value:null;
const token=value=>typeof value==='string'&&/^[A-Za-z][A-Za-z0-9-]{0,39}$/.test(value)?value:null;
const number=(x,min=0,max=1000)=>Number.isInteger(x)&&x>=min&&x<=max?x:null;
const side=x=>number(x,0,1);
const rank=x=>physicalCoordinates(x)?printed(x):number(x,2,14)??([103,106,108,212,213,214,215,216,304,308,310,312].includes(x)||Number.isInteger(x)&&[4,6,7,8,10,12].includes(Math.floor((x-400)/10))&&(x-400)%10>=0&&(x-400)%10<=3?x:null);
const pair=(arr,fn)=>Array.isArray(arr)?[fn(arr[0]),fn(arr[1])]:null;
const array=(a,fn,limit)=>Array.isArray(a)?a.slice(0,limit).map(fn).filter(x=>x!==null):[];
const enumValue=(x,list)=>list.includes(x)?x:null;
function event(e){
 if(!e||!kinds.has(e.kind)||number(e.round,1,10)===null)return null;
 return {kind:e.kind,round:e.round,ms:number(e.ms,0,86400000),side:side(e.side),
  phase:enumValue(e.phase,['play','shop','prepare','resolve','end']),
  rank:['deploy','infiltration','remove-card'].includes(e.kind)?rank(e.rank):null,
  otherRank:e.kind==='infiltration'?rank(e.otherRank):null,slot:number(e.slot,0,4),cost:number(e.cost,0,100),
  ability:token(e.ability),cp:pair(e.cp,numberSmall),hp:pair(e.hp,numberSmall),
  handCount:pair(e.handCount,numberSmall),deckCount:pair(e.deckCount,numberSmall),discardCount:pair(e.discardCount,numberSmall)};
}
const numberSmall=x=>number(x,0,200);
function scoring(v){
 if(!v||typeof v!=='object')return null;
 const o={};for(const key of ['base','faction','upgrade','total','smallStraight','allIn'])if(numberSmall(v[key])!==null)o[key]=v[key];
 if(Array.isArray(v.cardValues))o.cardValues=array(v.cardValues,numberSmall,5);
 if(v.signature)o.signature=token(v.signature.id??v.signature);
 if(v.alien)o.alien={synergy:numberSmall(v.alien.synergy),evolution:numberSmall(v.alien.evolution)};
 if(v.predator)o.predator={perCard:numberSmall(v.predator.perCard)};
 return o;
}
function physicalEntry(e){
 if(!e||number(e.seat,0,4)===null||number(e.position,1,13)===null||!factions.includes(e.faction)||rank(e.rank)!==e.rank)return null;
 return {seat:e.seat,position:e.position,faction:e.faction,rank:e.rank,deployed:e.deployed===true,combatValue:number(e.combatValue,0,12)??0,
 roundFinisher:e.roundFinisher===true,finalBlow:e.finalBlow===true,comboCompleted:e.comboCompleted===true,comebackWin:e.comebackWin===true,
 abilities:array(e.abilities,token,13)};
}
function round(r){
 if(!r||number(r.round,1,10)===null)return null;
 const swap=r.infiltration,hive=r.hiveInterference;
 return {
   round:r.round,...(Array.isArray(r.physicalLegacy)?{physicalLegacy:array(r.physicalLegacy,physicalEntry,65)}:{}),scores:pair(r.scores,numberSmall),life:pair(r.life,numberSmall),
   damage:pair(r.damage,numberSmall),rawDamage:pair(r.rawDamage,numberSmall),blocked:pair(r.blocked,numberSmall),
   cards:pair(r.cards,v=>array(v,rank,5)),details:pair(r.details,scoring),abilities:pair(r.abilities,token),
   extraPlayTriggers:pair(r.extraPlayTriggers,v=>array(v,x=>enumValue(x,['queen','drone']),2)),
   aftonEvents:array(r.aftonEvents,x=>x&&['assassin','countermeasure'].includes(x.type)?{type:x.type,side:side(x.side),effect:token(x.effect),rank:rank(x.rank)}:null,4),
   mimicEvents:array(r.mimicEvents,x=>x&&['copy','exchange'].includes(x.type)?{type:x.type,side:side(x.side),slot:number(x.slot,0,4),enemySlot:number(x.enemySlot,0,4),value:numberSmall(x.value)}:null,10),
   recon:array(r.recon,x=>x?{side:side(x.side),ownRank:rank(x.ownRank),opposingRank:rank(x.opposingRank),recovered:x.recovered===true}:null,4),
   allIn:r.allIn?{active:pair(r.allIn.active,x=>x===true),failed:pair(r.allIn.failed,x=>x===true),forfeitHp:pair(r.allIn.forfeitHp,numberSmall)}:null,
   infiltration:swap?{side:side(swap.side),rank:rank(swap.rank),ownSlot:number(swap.ownSlot,0,4),enemySlot:number(swap.enemySlot,0,4)}:null,
   hiveInterference:hive?{side:side(hive.side),awarded:numberSmall(hive.awarded),normal:numberSmall(hive.normal)}:null
 };
}
export function cleanReplay(value){
 return {
   version:build(value?.version),...(value?.physicalIdentity===1?{physicalIdentity:1}:{}),builds:pair(value?.builds,build),mode:enumValue(value?.mode,modes),
   factions:pair(value?.factions,v=>enumValue(v,factions)),tier:pair(value?.tier,v=>enumValue(v,['scout','swarm','invasion','extinction'])),
   difficulty:token(value?.difficulty),winner:number(value?.winner,-1,1),startingHp:numberSmall(value?.startingHp),
   durationMs:number(value?.durationMs,0,86400000),endReason:enumValue(value?.endReason,['forfeit','disconnect']),
   rounds:array(value?.rounds,round,10),events:array(value?.events,event,160),
   medalIds:array(value?.medalIds,token,30),surface:enumValue(value?.surface,['iPhone','iPad','Android','Desktop'])
 };
}
export function replayAction(body){
 return ['saveReplay','flagReplay','replay','replays'].includes(body?.action);
}
export async function handleReplay(body,user,rpc,reply){
 const action=body.action;
 if(action==='saveReplay'){
   const value=body.receipt, receipt=cleanReplay(value);
   if(!uuid(value?.id)||!receipt.version||!['career','competitive','practice'].includes(receipt.mode)||
    !receipt.factions?.every(Boolean)||receipt.winner===null||!receipt.rounds.length||!receipt.events.some(x=>x.kind==='match-end'))return reply({error:'Invalid match receipt.'},400);
   const r=await rpc('save_replay',user,{p_id:value.id,p_receipt:receipt});
   return r?.saved?reply(r):reply({error:r?.error==='limit'?'Daily replay upload limit reached.':'A claimed SUITS account is required.'},r?.error==='limit'?429:403);
 }
 if(action==='replays'){
  const data=await rpc('replays',user);
  return data?reply(data):reply({error:'Dev Room access is required.'},403);
 }
 if(!['solo','pvp'].includes(body.kind)||!(typeof body.key==='string'&&/^[0-9a-z_-]{1,80}$/i.test(body.key))||
  (body.kind==='pvp'&&!uuid(body.key)))return reply({error:'Invalid match.'},400);
 if(action==='replay'){
  if(body.kind==='solo'&&!/^[0-9a-f]{32}$/.test(body.token||''))return reply({error:'Invalid match.'},400);
  const result=await rpc('replay',user,{p_kind:body.kind,p_key:body.key,p_token:body.token??null});
  return result?reply({replay:cleanReplay(result)}):reply({error:'Finished match not found.'},404);
 }
 const note=typeof body.note==='string'?body.note.trim():'';
 if(note.length<3||note.length>500||!['bug','ui','audio','balance','other'].includes(body.category))return reply({error:'Enter a note from 3 to 500 characters.'},400);
 const result=await rpc('flag_replay',user,{p_kind:body.kind,p_key:body.key,p_category:body.category,p_note:note,p_build:build(body.version)});
 return result?.id?reply(result):reply({error:result?.error==='limit'?'Daily match report limit reached.':'Only a completed match on your account can be flagged.'},result?.error==='limit'?429:404);
}
