// Founder-only shared-engine pilot. No public presence, ranked results or progress writes.
import * as core from './suits-core.mjs';
import {startOnline,applyOnlineAction,advanceOnlineClock,onlineStatus,onlineView} from './pvp-core-adapter-v1115.mjs';
import {beginTrace} from './match-replay-v1075.mjs';
const table='suits_pvp_lab_sessions';
const validMode=m=>m==='bot'||m==='inactive';
export function newCoreLab(b,profile,rng,now){
 if(!core.ALL_FACTIONS.includes(b.faction)||!core.ALL_FACTIONS.includes(b.enemy)||!validMode(b.mode))return null;
 const s=startOnline([b.faction,b.enemy],{profiles:[profile,{founderCpPlaytest:true}]},rng,now);
 s.labCore=true;s.labMode=b.mode;s.labPlayerView=true;
 beginTrace(s,'shared-core-pilot');
 return s;
}
export function coreLabBot(s,rng,now){
 if(s.labMode!=='bot'||onlineStatus(s)!=='active')return false;
 const v=onlineView(s,1),p=s.players[1],st=v.clock.stage;
 if(!v.actionRequired)return false;
 let a=null;
 if(st==='resolve')a={action:'resolve-proceed',round:s.round};
 else if(st==='command'){
  const items=v.players[1].shop.filter(x=>x.owned&&!x.reason&&x.cost<=p.cp).sort((a,b)=>b.cost-a.cost);
  a={action:'shop',ability:items[0]?.id??null};
 }else if(st==='recon'){
  const own=[...p.hand].sort((a,b)=>core.value(a)-core.value(b))[0],enemy=[...v.recon.enemyHand].sort((a,b)=>core.value(b)-core.value(a))[0];
  a={action:'recon',ownRank:own,enemyRank:enemy,sabotage:own===2&&v.recon.canSabotage};
 }else if(st==='reaction')a={action:'second-chance',recover:true};
 else if(st==='sabotage')a={action:'sabotage-discard',slot:core.botSabotageSlot(s,1)};
 else if(st==='prepare'){
  const hand=[...p.hand].sort((a,b)=>core.value(a)-core.value(b)),high=hand.at(-1);
  if(p.remaining&&['mutation','overclock'].includes(p.ability))a={action:'prepare',rank:high};
  else if(p.remaining&&p.ability==='recall'&&p.discard.length)a={action:'prepare',rank:hand[0],other:[...p.discard].sort((a,b)=>core.value(b)-core.value(a))[0]};
  else if(p.remaining&&hand.length)a={action:'prepare',rank:hand[0]};
  else a={action:'ready'};
 }else if(st==='combat'){
  let rank=core.botCard(s,1);if(!p.hand.includes(rank)||!core.canDeployRank(p,rank))rank=v.players[1].legalRanks[0];
  a={action:'play',rank};
 }
 if(!a)return false;
 if(applyOnlineAction(s,1,a,rng,now))return true;
 if(st==='command')return applyOnlineAction(s,1,{action:'shop',ability:null},rng,now);
 if(st==='prepare')return applyOnlineAction(s,1,{action:'ready'},rng,now);
 if(st==='reaction')return applyOnlineAction(s,1,{action:'second-chance',recover:false},rng,now);
 return false;
}
export function coreLabView(row,now=Date.now()){
 const s=row.state;
 return {id:row.id,version:row.version,serverNow:now,status:onlineStatus(s),ranked:false,me:0,p1:'private-test-player',p2:'stratos-test-opponent',opponent:'STRATOS',testMatch:true,playerPlaytest:true,corePilot:true,state:onlineView(s,0)};
}
export async function handleCoreLab(b,uid,db,reply,rng,now=Date.now()){
 const scope=table+'?owner=eq.'+uid;
 if(b.action==='core-lab-start'){
  const profiles=await db('suits_profiles?user_id=eq.'+uid+'&select=user_id,snapshot');
  const s=newCoreLab(b,profiles[0]?.snapshot,rng,now);
  if(!s)return reply({error:'Invalid shared-engine configuration'},400);
  const rows=await db(table+'?on_conflict=owner','POST',{owner:uid,id:crypto.randomUUID(),version:0,state:s,updated_at:new Date(now).toISOString()},'resolution=merge-duplicates,return=representation');
  return reply({match:coreLabView(rows[0],now)});
 }
 const rows=await db(scope),m=rows[0];
 if(!m?.state?.labCore)return b.action==='core-lab-get'?reply({match:null}):reply({error:'Start a shared-engine playtest first'},404);
 const s=m.state;
 if(b.action==='core-lab-get'){
  if(onlineStatus(s)!=='active')return reply({match:coreLabView(m,now)});
  // A read advances at most one timed-out action or one bot action, under CAS.
  const changed=advanceOnlineClock(s,now,rng)||coreLabBot(s,rng,now);
  if(!changed)return reply({match:coreLabView(m,now)});
 }else{
  if(b.id!==m.id||b.version!==m.version)return reply({error:'Playtest changed; refresh'},409);
  if(onlineStatus(s)!=='active')return reply({error:'Match closed'},409);
  if(b.action==='core-lab-forfeit'){s.phase='end';s.winner=1;s.endReason='forfeit';s.clock.stage='end';s.clock.deadline=null;}
  else if(b.action==='core-lab-act'){
   if(!b.move||!applyOnlineAction(s,0,b.move,rng,now))return reply({error:'Action unavailable; refresh'},409);
  }else return reply({error:'Unknown shared-engine action'},400);
 }
 const updated=await db(scope+'&id=eq.'+m.id+'&version=eq.'+m.version,'PATCH',{state:s,version:m.version+1,updated_at:new Date(now).toISOString()});
 if(updated.length)return reply({match:coreLabView(updated[0],now)});
 if(b.action==='core-lab-get'){
  const fresh=(await db(scope))[0];return reply({match:fresh?.state?.labCore?coreLabView(fresh,now):null});
 }
 return reply({error:'Playtest changed; refresh'},409);
}
