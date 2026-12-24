import {visibleCp,recordCpEffect,tableAbilityStatuses} from './cp-status-model-v1207.mjs';
import {factions, value, bonus, shuffle, ALIEN, DRONE, DEMON, QUEEN, alienBonuses} from './suits-core.mjs';
import {universalCatalog,chooseDiscard,printed,mapPrinted,tag,tagged,zombie,supported,modifiedValue,highestSlot,warpActive,scoreMargin,discardChoices} from './universal-abilities-v1155.mjs';
import {straightRuns,expandedStraightLegal} from './afton-straight-v1118.mjs';
import {CRYSTALLINE,CRYSTAL_DECK,grow,resetGrowth} from './new-races-v1109.mjs';
import {resolveTableRound, lockTableTarget, denseFogCap, DENSE_FOG_DEFAULT} from './tables-rules.mjs';

export const TABLE_ENGINE_VERSION='tables-1';
export const TABLE_TIMERS=Object.freeze({target:15000,card:15000,reveal:4000,command:20000});
const rankDeck=()=>Array.from({length:13},(_,i)=>i+2);
export const TABLE_ARSENAL=Object.freeze({
 Diamonds:[{id:'shield',name:'Fortification',cost:3,desc:'Block 3 incoming combat damage.'},{id:'elite',name:'Elite Forces',cost:7,desc:'+5 score.'},{id:'iron',name:'Iron Fortress',cost:11,desc:'Block 10 incoming combat damage.'}],
 Verd:[{id:'growth',name:'Rapid Growth',cost:3,desc:'Draw one extra card if available.'},{id:'overgrowth',name:'Overgrowth',cost:4,desc:'Double ascending bonus.'},{id:'predatory',name:'Predatory Instinct',cost:8,desc:'+6 score.'},{id:'apex',name:'Apex Evolution',cost:12,desc:'+3 per deployed card.'}],
 'Afton Down':[{id:'regen',name:'Regeneration',cost:2,desc:'Restore 2 HP.'},{id:'harmony',name:'Collective Harmony',cost:4,desc:'Completed straights gain +3 score.'},{id:'restore',name:'Restoration',cost:8,desc:'Restore 6 HP.'}],
 Boffin:[{id:'overclock',name:'Overclock',cost:4,desc:'Select a card in hand. +4 score if deployed.'},{id:'singularity',name:'Singularity',cost:12,desc:'Double highest deployed card value.'}],
 [ALIEN]:[{id:'swarm-ascendancy',name:'Swarm Ascendancy',cost:4,desc:'Drones score 7; Demons cannot deploy. Requires 3 eligible cards.'}]
});
const SPECIAL={
 'Afton Down':[{id:'countermeasure',name:'Countermeasure',cost:3,desc:'Cancel the first card ability triggered by your chosen opponent. Base card value remains.'},{id:'reckoning',name:'Reckoning',cost:6,desc:'Target must reveal and discard a 3, 4 or 5 of their choice and lose that much HP. Misses still cost CP.'},{id:'infiltration',name:'Infiltration',cost:7,desc:'Round 3 onward, reply with a 2 to swap with the targeted opponent’s last deployment.'},{id:'assassin',name:'Assassin',cost:11,desc:'Remove the highest value card from your target’s hand before combat.'}],
 Verd:[{id:'symbiosis',name:'Symbiosis',cost:5,desc:'Fuse two discarded cards into a single deployment. If either other card is a face card or Ace, sacrifice one of those two.'},{id:'mutation',name:'Mutation',cost:2,desc:'Choose a hand card to gain +2 score when deployed.'}],
 Boffin:[{id:'advanced',name:'Advanced Recon',cost:7,desc:'Reveal target hand; discard one card from each hand. Optional Systems Sabotage: discard your 2 and spend 2 additional CP to force a battlefield sacrifice.'},{id:'surveil',name:'Surveillance',cost:1,desc:'Reveal one card from the target hand.'},{id:'analysis',name:'Data Analysis',cost:3,desc:'Reveal three cards from the target hand.'}],
 [ALIEN]:[{id:'synaptic-network',name:'Synaptic Network',cost:4,desc:'Reserve one unit on your turn; deploy it after the next opposing deployment.'}],
 Diamonds:[{id:'retreat',name:'Tactical Retreat',cost:2,desc:'Exchange one hand card for a card from the deck.'},{id:'recall',name:'Veteran Recall',cost:4,desc:'Exchange a hand card for one from your discard.'}]
};
const alienDeck=()=>[...Array(7).fill(DRONE),...Array(5).fill(DEMON),QUEEN];
const isAlien=p=>p.faction===ALIEN;
const allowedRank=(p,r)=>!(p.universalBlocked??[]).includes(r)&&expandedStraightLegal({...p,played:p.played.map(printed),hand:p.hand.map(printed)},printed(r))&&(p.ability!=='swarm-ascendancy'||printed(r)!==DEMON);
const baseCardValue=r=>r>=20000?r-20000:value(r);
const cardValue=(p,r,slot)=>{const v=modifiedValue(r,baseCardValue)+(p.ability==='swarm-ascendancy'&&printed(r)===DRONE?1:0);return slot!=null&&p.universalHalf?.includes(slot)?Math.floor(v/2):v};
const limit=p=>Math.max(p.universalMinimum??0,(isAlien(p)?3+Number(!p.cancelledQueen&&(p.originalPlayed??p.played).map(printed).includes(QUEEN))+Number(!p.cancelledDrone&&(p.originalPlayed??p.played).map(printed).filter(x=>x===DRONE).length>=3):(p.offensiveLength??3))+(p.universalExtra??0));
const canDeploy=p=>!p.eliminated&&p.played.length+Number(p.reserve!=null)<limit(p)&&(p.hand.some(r=>allowedRank(p,r))||p.ability==='symbiosis'&&!p.fused&&new Set(p.spent).size>=2);
const commandOptions=(p,s)=>[...(TABLE_ARSENAL[p.faction]||[]),...(s.specialized?SPECIAL[p.faction]||[]:[]),...(Array.isArray(p.deckAbilities)&&['Diamonds','Verd','Boffin'].includes(p.faction)?[{id:'full-offensive',name:'Full Offensive',cost:8,desc:'Round 3 onward, deploy a five-card consecutive hand.',length:5}]:[]),...(s.aftonExpanded&&p.faction==='Afton Down'?[{id:'afton-straight-4',name:'Four-card straight',cost:5,desc:'Deploy four consecutive ranks. +9 faction score.',length:4},{id:'afton-straight-5',name:'Five-card straight',cost:10,desc:'Deploy five consecutive ranks. Base +11, minimum 45 score.',length:5}]:[])].map(a=>({...a,available:(p.cp??0)>=a.cost&&(!a.length||straightRuns([],p.hand.map(printed),a.length).length>0)&&(a.id!=='full-offensive'||s.round>=3&&p.hand.length===5)&&(a.id!=='swarm-ascendancy'||p.hand.filter(r=>printed(r)!==DEMON).length>=3)&&(a.id!=='infiltration'||s.round>=3&&s.leader!==p.id&&p.hand.some(r=>printed(r)===2))&&(a.id!=='symbiosis'||new Set(p.spent).size>=2)&&(a.id!=='retreat'||p.deck.length>0)&&(a.id!=='recall'||p.spent.length>0)})) .concat(s.universal&&(p.faction!==CRYSTALLINE||s.crystalCP)?universalCatalog(p,p.spent):[]).filter(a=>!Array.isArray(p.deckAbilities)||p.deckAbilities.includes(a.id));
const event=(s,e)=>(s.abilityEvents??=[]).push({round:s.round,...e});
const queue=(s,e)=>(s.reactions??=[]).push(e);
function tableCounter(s,p,effect,rank){
 const counter=activePlayers(s).find(q=>q.faction==='Afton Down'&&q.ability==='countermeasure'&&!q.counterUsed&&s.targets[q.id]===p.id);
 if(!counter)return false;
 counter.counterUsed=true;event(s,{kind:'countermeasure',actor:counter.id,target:p.id,effect,rank});return true;
}
function discardHand(p,r){const i=p.hand.indexOf(r);check(i>=0,'Card unavailable');p.hand.splice(i,1);p.spent.push(mapPrinted(r,resetGrowth))}
function removeSlot(s,p,i){const r=p.played[i],owner=player(s,p.owners?.[i]??p.id);p.played.splice(i,1);p.owners?.splice(i,1);if(r<20000){if(zombie(r))(owner.removed??=[]).push(r);else owner.spent.push(s.crystalCP?mapPrinted(r,resetGrowth):r)}return r}
function universalOptions(s,p){
 const q=player(s,s.targets[p.id]);if(!q||q.eliminated)return null;
 const own=p.played.map((rank,slot)=>({rank,slot})).filter(x=>supported(x.rank)&&(p.owners?.[x.slot]??p.id)===p.id);
 const enemy=q.played.map((rank,slot)=>({rank,slot})).filter(x=>supported(x.rank)&&(q.owners?.[x.slot]??q.id)===q.id);
 if(p.ability==='boomerang')return q.hand.some(r=>allowedRank(q,r))&&enemy.length?{kind:'boomerang',target:q.id,enemySlots:enemy}:null;
 if(p.ability==='annex')return own.length&&enemy.length?{kind:'annex',target:q.id,slots:own,enemySlots:enemy}:null;
 return null;
}
function retriggerEntry(s,p,r,slot){
 const rank=printed(r);
 if(rank===QUEEN){if(p.deck.length)p.hand.push(p.deck.pop());p.universalMinimum=Math.max(p.universalMinimum??0,p.played.length+1)}
 if(rank===DRONE&&p.played.map(printed).filter(x=>x===DRONE).length===3&&!p.universalDrone){p.universalDrone=true;p.universalMinimum=Math.max(p.universalMinimum??0,p.played.length+1)}
}
function applyUniversalReaction(s,p,a){
 const opt=universalOptions(s,p);if(!opt)return;
 const q=player(s,opt.target),enemySlot=a.other;
 check(opt.enemySlots.some(x=>x.slot===enemySlot),'Choose an enemy battlefield card');
 if(opt.kind==='boomerang'){
  const r=q.played[enemySlot];q.universalMinimum=Math.max(q.universalMinimum??0,q.played.length);
  q.played.splice(enemySlot,1);q.owners?.splice(enemySlot,1);
  if(zombie(r))(q.removed??=[]).push(r);else{const token=tag(s,r,q.faction);q.hand.push(token);(q.universalBlocked??=[]).push(token)}
  event(s,{kind:'boomerang',actor:p.id,target:q.id,rank:r});
 }else{
  check(opt.slots.some(x=>x.slot===a.slot),'Choose one of your battlefield cards');
  const own=p.played[a.slot],enemy=q.played[enemySlot];
  p.played[a.slot]=tag(s,enemy,q.faction);q.played[enemySlot]=tag(s,own,p.faction);
  (p.owners??=p.played.map(()=>p.id))[a.slot]=p.id;(q.owners??=q.played.map(()=>q.id))[enemySlot]=q.id;
  retriggerEntry(s,p,enemy,a.slot);retriggerEntry(s,q,own,enemySlot);
  event(s,{kind:'annex',actor:p.id,target:q.id,rank:own,other:enemy});
 }
 s.lastDeployment=null;
}
function combatGroup(s,id){return s.combatGroups?.find(g=>g.ids.includes(id))}
const deploymentTurn=(s,id)=>s.parallelCombat?combatGroup(s,id)?.turn===id:s.turn===id;
const deploymentDeadline=(s,id)=>s.parallelCombat?combatGroup(s,id)?.deadline:s.deadline;
const lastDeployment=(s,id)=>s.parallelCombat?combatGroup(s,id)?.lastDeployment:s.lastDeployment;
const reserveOpponent=(s,p)=>activePlayers(s).some(q=>q.id!==p.id&&(!s.parallelCombat||q.id===s.targets[p.id])&&canDeploy(q));
function refreshCombatClock(s){
 const pending=s.combatGroups.filter(g=>g.turn!==null).sort((a,b)=>a.deadline-b.deadline);
 s.turn=pending[0]?.turn??null;s.deadline=pending[0]?.deadline??null;
}
function beginCombatTurns(s,now){
 delete s.recallDeployment;
 s.phase='combat';
 if(!s.parallelCombat){
  const alive=activePlayers(s),lead=alive.find(p=>p.id===s.leader&&canDeploy(p))||alive.find(canDeploy);
  if(!lead){finishDeployment(s,now);return}
  s.turn=lead.id;s.deadline=now+TABLE_TIMERS.card;return;
 }
 const ids=activePlayers(s).map(p=>p.id),remaining=new Set(ids);
 const order=Array.from({length:s.players.length},(_,i)=>s.players[(Math.max(0,seatIndex(s,s.leader))+i)%s.players.length].id);
 s.combatGroups=[];
 while(remaining.size){
  const group=new Set([remaining.values().next().value]);
  let changed=true;
  while(changed){changed=false;for(const id of ids){const target=s.targets[id];if(group.has(id)||group.has(target)){for(const x of [id,target])if(remaining.has(x)&&!group.has(x)){group.add(x);changed=true}}}}
  for(const id of group)remaining.delete(id);
  const memberIds=order.filter(id=>group.has(id)),turn=memberIds.find(id=>canDeploy(player(s,id)))??null;
  s.combatGroups.push({ids:memberIds,turn,deadline:turn?now+TABLE_TIMERS.card:null,token:s.version+1,lastDeployment:null});
 }
 refreshCombatClock(s);
 if(s.turn===null)finishDeployment(s,now);
}
function nextReaction(s,now){
 while(s.reactions?.length&&player(s,s.reactions[0].chooser)?.eliminated)s.reactions.shift();
 if(s.reactions?.length){s.phase='reaction';s.turn=s.reactions[0].chooser;s.deadline=now+20000;return}
 if(s.reactionStage==='universal'){s.reactionStage=null;const next=activePlayers(s).find(canDeploy);if(next){if(s.parallelCombat)beginCombatTurns(s,now);else{s.phase='combat';s.turn=next.id;s.deadline=now+TABLE_TIMERS.card}return}finishDeployment(s,now);return}
 if(s.reactionStage==='settle'){s.reactionStage=null;resolveEngagement(s,now);return}
 s.reactionStage=null;
 const alive=activePlayers(s);if(alive.length<=1){s.phase='finished';s.turn=null;s.deadline=null;s.winner=alive[0]?.id??null;s.draw=!alive.length;return}
 for(const p of alive)if(!alive.some(q=>q.id===s.targets[p.id]))s.targets[p.id]=alive.find(q=>q.id!==p.id).id;
 s.active=alive.map(p=>p.id);beginCombatTurns(s,now);
}
function startSpecial(s,now){
 s.reactions=[];s.reactionStage='start';
 for(const p of activePlayers(s)){
  const q=player(s,s.targets[p.id]);if(!q)continue;
  if(p.ability==='reckoning'){
   if(q.hand.some(r=>[3,4,5].includes(printed(r))))queue(s,{kind:'reckoning',actor:p.id,chooser:q.id});
   else event(s,{kind:'reckoning',actor:p.id,target:q.id,hit:false,damage:0});
  }else if(p.ability==='assassin'&&q.hand.length){const rank=[...q.hand].sort((a,b)=>modifiedValue(b,baseCardValue)-modifiedValue(a,baseCardValue)||b-a)[0];q.hand.splice(q.hand.indexOf(rank),1);(q.removed??=[]).push(rank);event(s,{kind:'assassin',actor:p.id,target:q.id,rank})}
  else if(p.ability==='advanced')queue(s,{kind:'advanced',actor:p.id,chooser:p.id,target:q.id});
  else if(['surveil','analysis'].includes(p.ability)){const count=p.ability==='surveil'?1:3;p.intel={target:q.id,ranks:q.hand.slice(0,count)};recordCpEffect(s,p.id,p.ability,p.intel.ranks.length?'resolved':'missed',p.intel.ranks.length?p.intel.ranks.length+' OPPONENT CARD(S) REVEALED':'NO CARDS REVEALED')}
 }
 nextReaction(s,now);
}
function react(s,id,a,now){
 const q=s.reactions?.[0];check(s.phase==='reaction'&&q?.chooser===id,'Not your ability choice');const p=player(s,id),actor=player(s,q.actor);
 if(['boomerang','annex'].includes(q.kind)){applyUniversalReaction(s,p,a);p.universalUsed=true}
 else if(q.kind==='reckoning'){
  const eligible=p.hand.filter(r=>[3,4,5].includes(printed(r)));if(eligible.length&&!p.eliminated){check(eligible.includes(a.rank),'Choose a 3, 4 or 5');discardHand(p,a.rank);const before=p.life;p.life=Math.max(0,p.life-printed(a.rank));if(!p.life){p.eliminated=true;p.eliminationReason='hp'}event(s,{kind:q.kind,actor:q.actor,target:id,rank:a.rank,hit:true,damage:before-p.life,before,after:p.life})}else event(s,{kind:q.kind,actor:q.actor,target:id,hit:false,damage:0});
 }else if(q.kind==='advanced'){
  const target=player(s,q.target);if(!p.eliminated&&!target.eliminated&&p.hand.length&&target.hand.length){
   check(p.hand.includes(a.rank)&&target.hand.includes(a.other),'Choose one card from each hand');
   if(a.sabotage){check((!Array.isArray(p.deckAbilities)||p.deckAbilities.includes('systems-sabotage'))&&printed(a.rank)===2&&p.cp>=2,'Sabotage requires discarding a 2 and 2 CP');p.cp-=2;p.sabotage=true;p.concealedSabotage={id:"systems-sabotage",cost:2,round:s.round}}
   discardHand(p,a.rank);discardHand(target,a.other);event(s,{kind:'advanced',actor:id,target:target.id,rank:a.other,sabotage:!!a.sabotage});
  }
 }else if(q.kind==='symbiosis'||q.kind==='sabotage'){
  const legal=p.played.map((r,i)=>i).filter(i=>q.kind!=='symbiosis'||p.played[i]<20000);if(legal.length){check(legal.includes(a.slot),'Choose a deployed card');const rank=removeSlot(s,p,a.slot);event(s,{kind:q.kind,actor:q.actor,target:id,rank})}
 }
 s.reactions.shift();nextReaction(s,now);
}
function reactionView(s,viewer){
 const q=s.reactions?.[0];if(s.phase!=='reaction'||!q||q.chooser!==viewer)return null;const p=player(s,viewer);
 if(['boomerang','annex'].includes(q.kind))return universalOptions(s,p)??{kind:q.kind,slots:[],enemySlots:[]};
 if(q.kind==='reckoning')return {kind:q.kind,ranks:p.hand.filter(r=>[3,4,5].includes(printed(r)))};
 if(q.kind==='advanced'){const target=player(s,q.target);return {kind:q.kind,ranks:[...p.hand],enemyRanks:[...target.hand],sabotage:(!Array.isArray(p.deckAbilities)||p.deckAbilities.includes('systems-sabotage'))&&p.cp>=2&&p.hand.some(r=>printed(r)===2)}}
 return {kind:q.kind,slots:p.played.map((rank,slot)=>({rank,slot})).filter(x=>q.kind!=='symbiosis'||x.rank<20000)};
}
function finishDeployment(s,now){
 if(!s.specialized){resolveEngagement(s,now);return}
 for(const p of activePlayers(s))if(p.reserve!=null){p.hand.push(p.reserve);delete p.reserve;event(s,{kind:'synaptic-network',actor:p.id,returned:true})}
 if(s.universal){const p=activePlayers(s).find(p=>['boomerang','annex'].includes(p.ability)&&!p.universalUsed);if(p){const opt=universalOptions(s,p);if(opt){s.reactions=[{kind:opt.kind,actor:p.id,chooser:p.id,target:opt.target}];s.reactionStage='universal';nextReaction(s,now);return}p.universalUsed=true;event(s,{kind:p.ability,actor:p.id,miss:true});finishDeployment(s,now);return}}
 s.reactions=[];s.reactionStage='settle';
 for(const p of activePlayers(s))if(p.fused&&p.played.some(r=>printed(r)>=11&&printed(r)<=14))queue(s,{kind:'symbiosis',actor:p.id,chooser:p.id});
 for(const p of activePlayers(s))if(p.sabotage){const target=player(s,s.targets[p.id]);if(target?.played.length)queue(s,{kind:'sabotage',actor:p.id,chooser:target.id});else p.cp+=2}
 nextReaction(s,now);
}
function afterDeployment(s,id,now){
 if(s.parallelCombat){
  const g=combatGroup(s,id),next=nextSeat(s,seatIndex(s,id),q=>g.ids.includes(q.id)&&canDeploy(q));
  g.turn=next?.id??null;g.deadline=next?now+TABLE_TIMERS.card:null;g.token=s.version+1;
  refreshCombatClock(s);
  if(s.turn===null)finishDeployment(s,now);
  return;
 }
 if(activePlayers(s).every(q=>!canDeploy(q))){finishDeployment(s,now);return}
 const next=nextSeat(s,seatIndex(s,id),q=>canDeploy(q));check(next,'No eligible deployment seat');s.turn=next.id;s.deadline=now+TABLE_TIMERS.card;
}
function putCard(s,p,r,owner=p.id){
 p.played.push(r);(p.owners??=[]).push(owner);(p.originalPlayed??=[]).push(r);
 if(['overclock','mutation'].includes(p.ability)&&p.boostRank===r&&!p.boostCancelled){if(tableCounter(s,p,p.ability,r))p.boostCancelled=true;else recordCpEffect(s,p.id,p.ability,'active',p.ability==='overclock'?'+4 SCORE':'+2 SCORE')}
 if(isAlien(p)&&printed(r)===QUEEN){if(tableCounter(s,p,'queen',r))p.cancelledQueen=true;else if(p.deck.length)p.hand.push(p.deck.pop())}
 if(isAlien(p)&&printed(r)===DRONE&&p.originalPlayed.map(printed).filter(x=>x===DRONE).length===3&&tableCounter(s,p,'drone',r))p.cancelledDrone=true;
 const last={id:p.id,slot:p.played.length-1};s.lastDeployment=last;if(s.parallelCombat)combatGroup(s,p.id).lastDeployment=last
}
function releaseReserved(s,id){for(const p of activePlayers(s))if(p.id!==id&&p.reserve!=null&&(!s.parallelCombat||s.targets[p.id]===id)){const rank=p.reserve;delete p.reserve;putCard(s,p,rank);event(s,{kind:'synaptic-network',actor:p.id,rank})}}
function specialDeploy(s,id,a,now){
 const p=player(s,id);check(s.phase==='combat'&&deploymentTurn(s,id)&&canDeploy(p),'Not your deployment turn');
 if(a.type==='fuse'){check(p.ability==='symbiosis'&&!p.fused&&a.rank!==a.other&&p.spent.includes(a.rank)&&p.spent.includes(a.other),'Choose two distinct discarded cards');p.spent.splice(p.spent.indexOf(a.rank),1);p.spent.splice(p.spent.indexOf(a.other),1);(p.removed??=[]).push(a.rank,a.other);p.fused=true;putCard(s,p,20000+modifiedValue(a.rank,baseCardValue)+modifiedValue(a.other,baseCardValue));event(s,{kind:'fusion',actor:id,rank:a.rank,other:a.other});releaseReserved(s,id);afterDeployment(s,id,now)}
 else if(a.type==='infiltrate'){const q=player(s,s.targets[id]),last=lastDeployment(s,id);check(p.ability==='infiltration'&&!p.infiltrated&&p.hand.some(r=>printed(r)===2)&&last?.id===q?.id&&q.played[last.slot]<20000,'Infiltration unavailable');const rank=q.played[last.slot],owner=q.owners?.[last.slot]??q.id;const ownTwo=p.hand.find(r=>printed(r)===2);p.hand.splice(p.hand.indexOf(ownTwo),1);if(tableCounter(s,p,'infiltration',ownTwo)){p.infiltrated=true;putCard(s,p,ownTwo);releaseReserved(s,id);afterDeployment(s,id,now);return}q.played[last.slot]=ownTwo;(q.owners??=q.played.map(()=>q.id))[last.slot]=id;p.infiltrated=true;putCard(s,p,rank,owner);event(s,{kind:'infiltration',actor:id,target:q.id,rank});releaseReserved(s,id);afterDeployment(s,id,now)}
 else if(a.type==='reserve'){check(p.ability==='synaptic-network'&&!p.reserved&&p.hand.includes(a.rank)&&reserveOpponent(s,p),'Reserve unavailable');p.reserved=true;p.hand.splice(p.hand.indexOf(a.rank),1);p.reserve=a.rank;afterDeployment(s,id,now)}
}

function beginCommand(s,now){
 s.cpEffectEvents=[];delete s.combatGroups;s.phase='command';s.active=activePlayers(s).map(p=>p.id);s.targets={};s.turn=null;s.result=null;s.commands={};for(const p of activePlayers(s))if(p.faction===CRYSTALLINE&&!s.crystalCP)s.commands[p.id]=true;s.deadline=now+TABLE_TIMERS.command;if(s.active.every(id=>Object.hasOwn(s.commands,id)))beginTargeting(s,now);
}
function chooseCommand(s,id,ability,rank,now,other,slots){
 check(s.phase==='command'&&s.active.includes(id)&&!Object.hasOwn(s.commands,id),'Command already locked or unavailable');
 const p=player(s,id);
 if(ability!==null){const a=commandOptions(p,s).find(x=>x.id===ability);check(a?.available,'Ability unavailable or insufficient CP');
  if(['overclock','mutation','retreat','recall'].includes(ability))check(Number.isInteger(rank)&&p.hand.includes(rank),'Choose a card in your hand');
  if(['zombify','illegal-upgrade'].includes(ability)){check(chooseDiscard(s,p,p.spent,ability,slots),'Choose eligible discarded cards');recordCpEffect(s,id,ability,'resolved',ability==='zombify'?'1 DISCARDED CARD RECOVERED · −2 ATTACK':'2 DISCARDED CARDS UPGRADED · +2 ATTACK EACH')}
  p.cp-=a.cost;p.ability=ability;p.concealedCommand={id:ability,cost:a.cost,round:s.round};if(a.length)p.offensiveLength=a.length;
  if(['overclock','mutation'].includes(ability))p.boostRank=rank;
  if(ability==='retreat'){discardHand(p,rank);p.hand.push(p.deck.pop());recordCpEffect(s,id,ability,'resolved','HAND CARD EXCHANGED')}
  if(ability==='recall'){check(p.spent.includes(other),'Choose a discarded card');discardHand(p,rank);p.spent.splice(p.spent.indexOf(other),1);p.hand.push(other);recordCpEffect(s,id,ability,'resolved','1 DISCARDED CARD RECOVERED')}
  if(ability==='growth'){const available=p.deck.length>0;if(available)p.hand.push(p.deck.pop());recordCpEffect(s,id,ability,available?'resolved':'missed',available?'1 EXTRA CARD DRAWN':'NO EXTRA CARD DRAWN')}
  if(ability==='regen'||ability==='restore'){const before=p.life;p.life=Math.min(s.startingHp,p.life+(ability==='regen'?2:6));recordCpEffect(s,id,ability,p.life>before?'resolved':'missed',p.life>before?'+'+(p.life-before)+' HP RESTORED':'ALREADY AT MAXIMUM HP')}
 }
 s.commands[id]=true;
 if(s.active.every(x=>Object.hasOwn(s.commands,x)))beginTargeting(s,now);
}
const copy=x=>JSON.parse(JSON.stringify(x));
const check=(ok,msg)=>{if(!ok)throw Error(msg)};
const clock=now=>check(Number.isSafeInteger(now)&&now>=0,'Invalid server clock');
const activePlayers=s=>s.players.filter(p=>!p.eliminated);
const player=(s,id)=>s.players.find(p=>p.id===id);
const cardsLeft=p=>p.hand.length+p.deck.length;
const refill=p=>{while(p.hand.length<5&&p.deck.length)p.hand.push(p.deck.pop())};
const scoreParts=(p,target)=>{
 const base=p.played.reduce((sum,r,i)=>sum+cardValue(p,r,i),0),f=isAlien(p)?alienBonuses(p.played.map(printed),'swarm',0).total:bonus(p.faction,p.played.map(printed),target.played.map(printed),{aftonStraight:true,aftonExpanded:!!p.offensiveLength});
 const extra=p.ability==='elite'?5:p.ability==='overgrowth'?f:p.ability==='predatory'?6:p.ability==='apex'?3*p.played.length:p.ability==='harmony'&&f>0?3:['overclock','mutation'].includes(p.ability)&&!p.boostCancelled&&p.played.includes(p.boostRank)?(p.ability==='mutation'?2:4):p.ability==='singularity'&&!p.singularityCancelled?Math.max(0,...p.played.map((r,i)=>cardValue(p,r,i))):0;
 return {base,f,extra,total:base+f+extra};
};
const score=(p,target)=>scoreParts(p,target).total;
function nextSeat(s,from,eligible){
 for(let k=1;k<=s.players.length;k++){
  const p=s.players[(from+k)%s.players.length];if(eligible(p))return p;
 }
 return null;
}
const seatIndex=(s,id)=>s.players.findIndex(p=>p.id===id);
function randomIndex(rng,n){const x=rng();check(Number.isFinite(x)&&x>=0&&x<1,'Invalid server RNG');return Math.floor(x*n)}
function beginTargeting(s,now){
 delete s.combatGroups;s.phase='targeting';s.active=activePlayers(s).map(p=>p.id);s.targets={};s.turn=null;s.result=null;
 s.deadline=now+TABLE_TIMERS.target;
 if(s.careerFlow&&s.active.length===2){const [a,b]=s.active;s.targets={[a]:b,[b]:a};s.phase='combat';enterCombat(s,now)}
}
export function startTableMatch(seats,{startingHp=15,fog=DENSE_FOG_DEFAULT,now,rng,arsenal=false,careerFlow=false,specialized=false,aftonExpanded=false,universal=false,parallelCombat=false}={}){
 clock(now);check(typeof rng==='function','Server RNG required');denseFogCap(1,startingHp,fog);
 check(Array.isArray(seats)&&seats.length>=2&&seats.length<=5,'2–5 players required');
 check(seats.every(p=>typeof p.id==='string'&&/^[a-zA-Z0-9-]{1,64}$/.test(p.id)&&!Object.hasOwn(Object.prototype,p.id)&&(factions.includes(p.faction)||arsenal&&[ALIEN,CRYSTALLINE].includes(p.faction))),'Invalid seat or unsupported faction');
 check(new Set(seats.map(p=>p.id)).size===seats.length,'Duplicate seat');
 const players=seats.map(({id,faction,deckAbilities})=>{const p={id,faction,...(Array.isArray(deckAbilities)?{deckAbilities:[...deckAbilities]}:{}),life:startingHp,...(arsenal?{cp:0,ability:null}:{}),hand:[],deck:shuffle(faction===ALIEN?alienDeck():faction===CRYSTALLINE?CRYSTAL_DECK:rankDeck(),()=>randomIndex(rng,4294967296)/4294967296),played:[],spent:[],eliminated:false,eliminationReason:null};refill(p);return p});
 const s={engineVersion:TABLE_ENGINE_VERSION,version:0,round:1,startingHp,...(parallelCombat?{parallelCombat:true}:{}),...(arsenal?{arsenal:true}:{}),...(careerFlow?{careerFlow:true}:{}),...(specialized?{specialized:true}:{}),...(aftonExpanded?{aftonExpanded:true}:{}),...(universal&&specialized?{universal:true,crystalCP:true}:{}),fog:{...fog},players,leader:players[randomIndex(rng,players.length)].id,history:[],winner:null,draw:false,updatedAt:now};
 beginTargeting(s,now);return s;
}
function enterCombat(s,now){if(s.specialized){startSpecial(s,now);return}if(s.parallelCombat)beginCombatTurns(s,now);else{s.turn=s.leader;s.deadline=now+TABLE_TIMERS.card}}
function resolveEngagement(s,now){
 for(const p of activePlayers(s))if(p.ability==='singularity'&&p.played.length&&tableCounter(s,p,'singularity',p.played.reduce((best,r)=>cardValue(p,r)>cardValue(p,best)?r:best)))p.singularityCancelled=true;
 if(s.universal)for(const p of activePlayers(s))if(p.ability==='shield-breaker'){
  const q=player(s,s.targets[p.id]);if(!q)continue;
  const slot=highestSlot(q.played,(r,i)=>cardValue({...q,universalHalf:[]},r,i));if(slot<0)continue;
  if(!q.universalHalf?.includes(slot)){(q.universalHalf??=[]).push(slot);event(s,{kind:'shield-breaker',actor:p.id,target:q.id,rank:q.played[slot],slot,before:cardValue({...q,universalHalf:[]},q.played[slot],slot),after:cardValue(q,q.played[slot],slot)})}
 }
 const players=s.players.map(p=>({...p,attackTarget:s.targets[p.id],cardsLeft:cardsLeft(p),shield:p.ability==='shield'?3:p.ability==='iron'?10:0}));
 const out=resolveTableRound(players,score,p=>s.specialized?p.played.length:p.played.length?Math.min(limit(p),Math.max(3,p.played.length)):3,{round:s.round,startingHp:s.startingHp,fog:s.fog,warp:s.universal&&warpActive(s.players),...(s.specialized?{minimumRemaining:3}:{})});
 for(const p of players.filter(x=>!x.eliminated&&x.life>0)){
  const target=players.find(x=>x.id===p.attackTarget),extra=target?scoreParts(p,target).extra:0;
  if(extra>0&&['elite','overgrowth','predatory','apex','harmony','singularity','overclock','mutation'].includes(p.ability))recordCpEffect(s,p.id,p.ability,'resolved','+'+extra+' SCORE');
  if(['shield','iron'].includes(p.ability)){const blocked=Math.max(0,(out.rawDamage[p.id]??0)-(out.fog.absorbed[p.id]??0)-(out.damage[p.id]??0));if(blocked>0)recordCpEffect(s,p.id,p.ability,'resolved',blocked+' DAMAGE BLOCKED')}
 }
 // Only copy safe settlement fields back; targets and private deck state never enter public results.
 s.players.forEach((p,i)=>{p.life=out.players[i].life;p.eliminated=out.players[i].eliminated;p.eliminationReason=out.players[i].eliminationReason;if(s.arsenal&&!p.eliminated&&(p.faction!==CRYSTALLINE||s.crystalCP))p.cp+=5});
 const result={round:s.round,warp:!!(s.universal&&warpActive(s.players)),attacks:out.attacks,scores:out.scores,rawDamage:out.rawDamage,damage:out.damage,fog:out.fog,players:s.players.map(p=>({id:p.id,life:p.life,eliminated:p.eliminated,eliminationReason:p.eliminationReason,cards:[...p.played],ability:p.ability??null,cardsLeft:cardsLeft(p)})),finished:out.finished,winner:out.winner,draw:out.draw};
 if(s.specialized)result.abilityEvents=copy(s.abilityEvents??[]);s.result=result;s.history.push(copy(result));s.phase='reveal';s.turn=null;s.deadline=now+(s.careerFlow?6500:TABLE_TIMERS.reveal);
 s.winner=out.winner;s.draw=out.draw;
}
function deployTableCard(s,id,rank,now,handIndex){
 check(s.phase==='combat'&&deploymentTurn(s,id),'Not your deployment turn');
 const p=player(s,id);check(p&&!p.eliminated&&canDeploy(p)&&Number.isInteger(rank)&&p.hand.includes(rank)&&allowedRank(p,rank),'Card unavailable');
 const index=handIndex??p.hand.indexOf(rank);check(Number.isInteger(index)&&p.hand[index]===rank,'Card slot unavailable');p.hand.splice(index,1);if(s.specialized){putCard(s,p,rank);releaseReserved(s,id);afterDeployment(s,id,now);return}p.played.push(rank);if(isAlien(p)&&rank===QUEEN&&p.deck.length)p.hand.push(p.deck.pop());
 if(s.parallelCombat){afterDeployment(s,id,now);return}
 if(activePlayers(s).every(q=>!canDeploy(q))){resolveEngagement(s,now);return}
 const next=nextSeat(s,seatIndex(s,id),q=>canDeploy(q));
 check(next,'No eligible deployment seat');s.turn=next.id;s.deadline=now+TABLE_TIMERS.card;
}
const recallGroup=(s,id)=>s.parallelCombat?combatGroup(s,id):s;
const recallMembers=(s,id)=>s.parallelCombat?(combatGroup(s,id)?.ids??[]):s.active;
const recallPlayers=(s,id)=>s.players.filter(p=>recallMembers(s,id).includes(p.id));
const recallFingerprint=value=>JSON.stringify(value,(_,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v);
const recallEffects=s=>recallFingerprint([s.abilityEvents,s.cpEffectEvents,s.reactions]);
function clearTableRecall(s,id){const g=recallGroup(s,id);if(g)delete g.recallDeployment}
function deploy(s,id,rank,now,manual=false,handIndex){
 const group=recallGroup(s,id),p=player(s,id),index=handIndex??p?.hand.indexOf(rank),slot=p?.played.length;
 const previous=structuredClone(p),before=structuredClone(recallPlayers(s,id)),effects=recallEffects(s),oldLast=lastDeployment(s,id),deadline=deploymentDeadline(s,id),round=s.round;
 clearTableRecall(s,id);deployTableCard(s,id,rank,now,handIndex);
 if(!manual||s.phase!=='combat'||s.round!==round||!group||s.parallelCombat&&group.turn===id||!s.parallelCombat&&s.turn===id||!deploymentDeadline(s,id))return;
 const expected=before.find(q=>q.id===id);expected.hand.splice(index,1);expected.played.push(rank);
 if(s.specialized){(expected.owners??=[]).push(id);(expected.originalPlayed??=[]).push(rank)}
 if(recallFingerprint(before)!==recallFingerprint(recallPlayers(s,id))||effects!==recallEffects(s))return;
 group.recallDeployment={id,index,slot,rank,round,deadline,previous,oldLast,after:recallFingerprint(recallPlayers(s,id)),token:group.token};
}
function tableRecallView(s,id,now=null){
 const group=recallGroup(s,id),m=group?.recallDeployment;
 if(s.phase!=='combat'||!m||m.id!==id||m.round!==s.round||group.token!==m.token||recallFingerprint(recallPlayers(s,id))!==m.after||now!==null&&now>=m.deadline)return null;
 return {index:m.index,slot:m.slot,rank:m.rank,token:m.token};
}
function recallTableCard(s,id,now){
 check(tableRecallView(s,id,now),'Recall window closed');
 const group=recallGroup(s,id),m=group.recallDeployment,deadline=deploymentDeadline(s,id);
 s.players[s.players.findIndex(p=>p.id===id)]=m.previous;
 group.lastDeployment=m.oldLast??null;group.turn=id;group.deadline=Math.min(deadline,m.deadline);
 if(s.parallelCombat){group.token=s.version+1;refreshCombatClock(s)}
 delete group.recallDeployment;
}
function commit(s,now){s.version++;s.updatedAt=now;return s}
// Rebase concurrent independent choices only within the same round and phase.
export function rebaseTableAction(state,actor,action){
 if(!action||!Number.isSafeInteger(action.version)||action.version>state.version)return null;
 if(state.parallelCombat&&['play','fuse','infiltrate','reserve'].includes(action.type)&&state.phase==='combat'){
  const g=combatGroup(state,actor);
  if(g?.turn!==actor)return null;
  if(action.version===state.version&&action.turnToken==null)return action;
  if(action.round!==state.round||action.phase!==state.phase||action.turnToken!==g.token)return null;
  return {...action,version:state.version};
 }
 if(action.type==='recall-deploy'){
  const m=tableRecallView(state,actor);
  if(!m||action.round!==state.round||action.phase!==state.phase||state.parallelCombat&&action.turnToken!==m.token)return null;
  return state.parallelCombat?{...action,version:state.version}:action.version===state.version?action:null;
 }
 if(action.version===state.version)return action;
 if(!['target','command'].includes(action.type)||action.round!==state.round||action.phase!==state.phase)return null;
 if(action.type==='target'&&(state.phase!=='targeting'||Object.hasOwn(state.targets,actor)))return null;
 if(action.type==='command'&&(state.phase!=='command'||Object.hasOwn(state.commands??{},actor)))return null;
 return {...action,version:state.version};
}
export function applyTableAction(state,actor,action,now){
 clock(now);check(state.engineVersion===TABLE_ENGINE_VERSION,'Unsupported match version');
 check(action&&action.version===state.version,'Stale action: refresh match');
 check(now>=state.updatedAt,'Stale server clock');
 const deadline=state.phase==='combat'&&state.parallelCombat?deploymentDeadline(state,actor):state.deadline;
 check(deadline!=null&&now<deadline,'Phase deadline passed');
 if(state.parallelCombat&&state.phase==='combat'&&action.turnToken!=null)check(action.turnToken===combatGroup(state,actor)?.token,'Stale deployment turn');
 const p=player(state,actor);check(p&&!p.eliminated,'Not an active combatant');
 const s=copy(state);
 if(action.type==='command'){check(s.arsenal,'Command unavailable');chooseCommand(s,actor,action.ability??null,action.rank,now,action.other,action.slots)}else if(action.type==='target'){
  const locked=lockTableTarget(s,actor,action.target);
  s.targets=locked.targets;s.phase=locked.phase;
  if(s.phase==='combat')enterCombat(s,now);
 }else if(action.type==='recall-deploy'){recallTableCard(s,actor,now)}else if(action.type==='play'){deploy(s,actor,action.rank,now,true,action.handIndex)}else if(s.specialized&&action.type==='react'){react(s,actor,action,now)}else if(s.specialized&&['fuse','infiltrate','reserve'].includes(action.type)){clearTableRecall(s,actor);specialDeploy(s,actor,action,now)}
 else throw Error('Unsupported match action');
 if(typeof action.requestId==='string'&&/^[a-zA-Z0-9-]{1,80}$/.test(action.requestId)){s.receipts=(s.receipts??[]).filter(x=>x.actor!==actor||x.id!==action.requestId).slice(-39);s.receipts.push({actor,id:action.requestId})}
 return commit(s,now);
}
// Server-only tick. Persist with a compare-and-swap on the old version.
// Target timeouts select a legal opponent; deployment timeouts use the lowest-valued legal card.
export function advanceTableClock(state,now,rng){
 clock(now);check(state.engineVersion===TABLE_ENGINE_VERSION,'Unsupported match version');
 check(now>=state.updatedAt,'Stale server clock');
 if(state.deadline===null||now<state.deadline)return state;
 const s=copy(state);
 if(s.phase==='command'){
  for(const id of s.active)if(s.phase==='command'&&!Object.hasOwn(s.commands,id))chooseCommand(s,id,null,null,now);
 }else if(s.phase==='targeting'){
  check(typeof rng==='function','Server RNG required');
  for(const id of s.active){
   if(Object.hasOwn(s.targets,id))continue;
   const choices=s.active.filter(x=>x!==id);
   s.targets[id]=choices[randomIndex(rng,choices.length)];
  }
  s.phase='combat';enterCombat(s,now);
 }else if(s.phase==='reaction'){const q=s.reactions[0],v=reactionView(s,q.chooser);react(s,q.chooser,{rank:v.ranks?.[0],other:v.enemySlots?.[0]?.slot??v.enemyRanks?.[0],slot:v.slots?.[0]?.slot},now)
 }else if(s.phase==='combat'){
  const due=s.parallelCombat?s.combatGroups.find(g=>g.turn&&g.deadline<=now)?.turn:s.turn;const p=player(s,due);check(p,'No timeout card available');if(s.specialized&&!p.hand.some(r=>allowedRank(p,r))&&p.ability==='symbiosis'){const ranks=[...new Set(p.spent)];clearTableRecall(s,p.id);specialDeploy(s,p.id,{type:'fuse',rank:ranks[0],other:ranks[1]},now);return commit(s,now)}
  const rank=p.hand.filter(r=>allowedRank(p,r)).sort((a,b)=>cardValue(p,a)-cardValue(p,b)||a-b)[0];deploy(s,p.id,rank,now);
 }else if(s.phase==='reveal'){
  if(s.result.finished){s.phase='finished';s.deadline=null}
  else {
   const next=nextSeat(s,seatIndex(s,s.leader),p=>!p.eliminated);
   s.leader=next.id;s.round++;
   if(s.specialized){for(const p of s.players)for(const [i,r] of p.played.entries())if(r<20000){const owner=player(s,p.owners?.[i]??p.id);if(zombie(r)||p.universalHalf?.includes(i))(owner.removed??=[]).push(r);else owner.spent.push(s.crystalCP?mapPrinted(r,resetGrowth):r)}for(const p of s.players){p.played=[];p.owners=[];p.originalPlayed=[];delete p.fused;delete p.infiltrated;delete p.reserved;delete p.sabotage;delete p.intel;delete p.counterUsed;delete p.boostCancelled;delete p.singularityCancelled;delete p.cancelledQueen;delete p.cancelledDrone;delete p.universalUsed;delete p.universalBlocked;delete p.universalMinimum;delete p.universalExtra;delete p.universalDrone;delete p.universalHalf;if(p.reserve!=null){p.hand.push(p.reserve);delete p.reserve}}s.lastDeployment=null;s.abilityEvents=[]}
   for(const p of s.players){p.spent.push(...p.played.map(r=>s.crystalCP?mapPrinted(r,resetGrowth):r));p.played=[];if(s.arsenal){p.ability=null;delete p.boostRank;delete p.offensiveLength}if(!p.eliminated){if(p.faction===CRYSTALLINE)p.hand=p.hand.map(r=>mapPrinted(r,grow));refill(p)}}
   if(s.arsenal)beginCommand(s,now);else beginTargeting(s,now);
  }
 }else throw Error('Invalid phase');
 return commit(s,now);
}
// Only this projection may be sent to a client. Never expose the raw state.
const mappedLegal=p=>p.hand.filter(r=>allowedRank(p,r));
export function tableMatchView(s,viewer,now=null){
 const own=player(s,viewer);check(own,'Not seated at this match');
 const revealed=s.phase==='reveal'||s.phase==='finished';
 const group=s.parallelCombat&&s.phase==='combat'?combatGroup(s,viewer):null;
 const localTurn=s.parallelCombat&&s.phase==='combat'?(group?.turn??null):s.turn;
 const localDeadline=s.parallelCombat&&s.phase==='combat'?(group?.deadline??null):s.deadline;
 const last=lastDeployment(s,viewer);
 const cpStatuses=tableAbilityStatuses(s,viewer);
 return {...(tableRecallView(s,viewer,now)?{recallDeployment:tableRecallView(s,viewer,now)}:{}),cpStatuses,engineVersion:s.engineVersion,version:s.version,careerFlow:!!s.careerFlow,universal:!!s.universal,warp:!!(s.universal&&warpActive(s.players)&&s.phase!=='command'),round:s.round,startingHp:s.startingHp,phase:s.phase,leader:s.leader,turn:localTurn,deadline:localDeadline,...(s.parallelCombat?{parallelCombat:true,...(s.phase==='combat'?{turnToken:group?.turn===viewer?group.token:null,engagementReady:!!group&&!group.turn}:{})}:{}),
 fog:{active:s.round===1,cap:denseFogCap(s.round,s.startingHp,s.fog)},
 players:s.players.map(p=>({id:p.id,faction:p.faction,life:p.life,cardsLeft:cardsLeft(p),handCount:p.hand.length,deckCount:p.deck.length,discardCount:p.spent.length,played:[...p.played],cardValues:p.played.map((r,i)=>cardValue(p,r,i)),eliminated:p.eliminated,eliminationReason:p.eliminationReason,targetLocked:Object.hasOwn(s.targets,p.id),...(s.arsenal?{cp:visibleCp(s,p,p.id,viewer,cpStatuses),commandLocked:Object.hasOwn(s.commands??{},p.id),ability:p.id===viewer?p.ability:null,limit:p.id!==viewer&&!isAlien(p)&&p.played.length<=3?Math.min(3,limit(p)):limit(p)}:{})})),
 ...(s.arsenal?{arsenal:true,ownAbilities:s.phase==='command'&&!own.eliminated&&!Object.hasOwn(s.commands,viewer)?commandOptions(own,s):[],ownLegal:mappedLegal(own)}:{}),
 ...(s.specialized?{specialized:true,ownDiscard:[...own.spent],ownReaction:reactionView(s,viewer),ownIntel:own.intel??null,abilityEvents:(s.abilityEvents??[]).filter(e=>revealed||e.actor===viewer||e.target===viewer),ownSpecial:s.phase==='combat'&&localTurn===viewer?{fuse:own.ability==='symbiosis'&&!own.fused?[...new Set(own.spent)]:[],infiltrate:own.ability==='infiltration'&&!own.infiltrated&&own.hand.some(r=>printed(r)===2)&&last?.id===s.targets[viewer]&&player(s,s.targets[viewer])?.played[last?.slot]<20000,reserve:own.ability==='synaptic-network'&&!own.reserved&&reserveOpponent(s,own)}:null}:{}),
 ownHand:own.eliminated?[]:[...own.hand],ownTarget:s.targets[viewer]??null,
 ...(revealed?{targets:{...s.targets},result:copy(s.result)}:{}),
 history:copy(s.history),winner:s.winner,draw:s.draw};
}
