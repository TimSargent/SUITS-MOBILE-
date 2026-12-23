// One presentation contract for solo, Warfare and Tables. No hidden ranks,
// private targets, pending purchases or deck order leave this projection.
import {printed,upgraded,zombie} from './universal-abilities-v1155.mjs';
export const CP_NAMES=Object.freeze({
 retreat:'Tactical Retreat',shield:'Fortification',recall:'Veteran Recall',elite:'Elite Forces',iron:'Iron Fortress',
 mutation:'Mutation',growth:'Rapid Growth',overgrowth:'Overgrowth',predatory:'Predatory Instinct',apex:'Apex Evolution',
 symbiosis:'Symbiosis','parasitic-roots':'Parasitic Roots','mass-extinction':'Mass Extinction','undying-roots':'Undying Roots',
 regen:'Regeneration',countermeasure:'Countermeasure',harmony:'Collective Harmony',restore:'Restoration',assassin:'Assassin',
 infiltration:'Infiltration',reckoning:'Reckoning','afton-straight-4':'Four-card Straight','afton-straight-5':'Five-card Straight',
 surveil:'Surveillance',analysis:'Data Analysis',overclock:'Overclock',advanced:'Advanced Recon','systems-sabotage':'Systems Sabotage',singularity:'Singularity',
 'swarm-ascendancy':'Swarm Ascendancy','synaptic-network':'Synaptic Network','full-offensive':'Full Offensive',
 zombify:'Zombify','illegal-upgrade':'Illegal Upgrade',boomerang:'Boomerang','warp-world':'Warp World','shield-breaker':'Shield Breaker',annex:'Annex',ghost:'Ghost',reverse:'Reverse',
 'share-the-wealth':'Share the Wealth','all-in':'All In','second-chance':'Second Chance',resource:'Resourcefulness',ascend:'Ascension'
});
export const cpName=id=>CP_NAMES[id]??String(id??'').split('-').map(x=>x.charAt(0).toUpperCase()+x.slice(1)).join(' ');
const n=x=>Number.isFinite(x)?x:0;
const count=(v,singular,plural=singular+'S')=>v+' '+(v===1?singular:plural);
const score=v=>'+'+v+' SCORE';
const noEffect='NO EFFECT';
const scores=new Set(['elite','overgrowth','predatory','apex','harmony','singularity','overclock','mutation']);
const defenses=new Set(['shield','iron','ascend']);
const extra=new Set(['full-offensive','afton-straight-4','afton-straight-5']);
const heal=new Set(['regen','restore','ascend']);
const discardEffects=new Set(['symbiosis','parasitic-roots','undying-roots']);
const canonical=id=>id==='fusion'?'symbiosis':id==='sabotage'?'systems-sabotage':id==='reverse-card'||id==='reverse-hp'?'reverse':id;
export function recordCpEffect(s,actor,id,state,detail,{privateOnly=false}={}){
 if(!CP_NAMES[id]||!['active','resolved','refunded','missed'].includes(state))return;
 (s.cpEffectEvents??=[]).push({actor,id,state,detail,round:s.round,...(privateOnly?{privateOnly:true}:{})});
}
function collector(viewer,opponentName){
 const rows=new Map();
 const put=(actor,id,state,detail,override)=>{
  id=canonical(id);if(!CP_NAMES[id])return;
  const key=String(actor)+':'+id;
  const side=actor===null?null:actor===viewer?0:1;
  const who=side===null?'':side===0?'YOUR ':opponentName?opponentName(actor).toUpperCase()+' · ':'ENEMY ';
  // All labels are generated from known effects, not client command choices.
  const title=override??who+cpName(id).toUpperCase()+' '+state.toUpperCase();
  rows.set(key,{actor,side,id,state,title,detail});
 };
 return {put,rows:()=>[...rows.values()].sort((a,b)=>Number(b.id==='warp-world')-Number(a.id==='warp-world'))};
}
function publicRecorded(s,viewer,put){
 for(const e of s.cpEffectEvents??[])if(e.round===s.round&&(!e.privateOnly||e.actor===viewer))put(e.actor,e.id,e.state,e.detail);
}
function universalEvent(e,put){
 const actor=e.actor??e.side,id=e.kind;
 if(!['boomerang','annex','shield-breaker'].includes(id))return;
 if(e.miss){put(actor,id,'missed','NO ELIGIBLE TARGET');return}
 const detail=id==='boomerang'?(zombie(e.rank)?'CARD EXILED':'CARD RETURNED TO HAND'):id==='annex'?'BATTLEFIELD CARDS EXCHANGED':Number.isFinite(e.before)&&Number.isFinite(e.after)?e.before+' → '+e.after+' POINTS · CARD EXILED':'CARD VALUE REDUCED';
 put(actor,id,'resolved',detail);
}
function publicEvent(e,put,resolved,viewer){
 const actor=e.actor??e.side,id=canonical(e.kind??e.type??e.ability);
 if(['boomerang','annex','shield-breaker'].includes(id)){universalEvent(e,put);return}
 if(e.refunded){if(actor===viewer)put(actor,id,'refunded','CP RETURNED');return}
 if(id==='reckoning')put(actor,id,e.hit?'resolved':'missed',e.hit?'−'+n(e.damage)+' ENEMY HP':'NO ELIGIBLE CARD');
 else if(id==='assassin')put(actor,id,'resolved','CARD PERMANENTLY REMOVED');
 else if(id==='countermeasure')put(actor,id,'resolved','CARD ABILITY CANCELLED');
 else if(id==='advanced')put(actor,id,'resolved','ONE CARD DISCARDED FROM EACH HAND');
 else if(id==='systems-sabotage')put(actor,id,'resolved','ENEMY DEPLOYMENT SACRIFICED');
 else if(id==='infiltration')put(actor,id,'resolved','BATTLEFIELD CARDS SWAPPED');
 else if(id==='symbiosis')put(actor,id,'resolved',e.kind==='fusion'||e.other!=null?'TWO DISCARDS FUSED':'BATTLEFIELD SACRIFICE RESOLVED');
 else if(id==='parasitic-roots')put(actor,id,'resolved','DISCARDED CARD DEPLOYED');
 else if(id==='undying-roots')put(actor,id,'resolved','DISCARDED CARD RESTORED');
 else if(id==='mass-extinction')put(actor,id,'resolved','−'+n(e.damage)+' ENEMY HP');
 else if(id==='synaptic-network')put(actor,id,'resolved',e.returned?'RESERVED UNIT RETURNED':'RESERVED UNIT DEPLOYED');
 else if(id==='reverse'){
  const owner=e.side??actor,hpTarget=(e.actor??(1-owner))===viewer?'YOUR':'ENEMY';
  let detail;
  if(e.kind==='reverse-hp'){
   const potential=n(e.amount);
   if(!resolved)detail='UP TO '+potential+' DAMAGE TO '+hpTarget+' HP AT RESOLUTION';
   else if(!Number.isFinite(e.damage))detail='ACTUAL HP LOSS UNRECORDED · '+potential+' POTENTIAL';
   else if(e.damage===0)detail='NO ADDITIONAL HP LOST · '+(hpTarget==='YOUR'?'YOU WERE':'ENEMY WAS')+' ALREADY DEFEATED';
   else detail=hpTarget+' HP −'+e.damage+(e.damage<potential?' · '+potential+' POTENTIAL':'');
  }else detail=Number.isFinite(e.before)&&Number.isFinite(e.after)?e.before+' → '+e.after+' POINTS':'COMBAT VALUE REDUCED';
  put(owner,id,e.kind==='reverse-hp'&&!resolved?'active':'resolved',detail);
 }
}
function deploymentStatuses(p,actor,id,target,resolved,put){
 const played=p.played??[];
 if(['overclock','mutation'].includes(id)&&target!=null&&played.includes(target)&&!p.boostCancelled&&!resolved)
  put(actor,id,'active',score(id==='overclock'?4:2));
 if(id==='swarm-ascendancy'&&played.some(r=>printed(r)===106))
  put(actor,id,resolved?'resolved':'active','DRONES · 7 POINTS');
 if(extra.has(id)&&played.length>3)
  put(actor,id,resolved?'resolved':'active',count(p.offensiveLength??(id==='afton-straight-4'?4:5),'CARD')+' STRAIGHT');
 // Only the deployed tagged cards are public. Do not count tags in hidden zones.
 if(played.some(upgraded))put(actor,'illegal-upgrade',resolved?'resolved':'active','DEPLOYED UPGRADE · +2 ATTACK');
 if(played.some(zombie))put(actor,'zombify',resolved?'resolved':'active',resolved?'RECOVERED CARD EXILED':'−2 ATTACK · EXILE AFTER PLAY');
}
export function duelAbilityStatuses(s,viewer=0){
 if(!s?.players)return [];
 const {put,rows}=collector(viewer),r=s.result?.round===s.round&&['resolve','end','shop'].includes(s.phase)?s.result:null;
 const active=['prepare','play'].includes(s.phase),resolved=!!r;
 if(r?.warp||active&&s.players.some(p=>p.ability==='warp-world'))
  put(null,'warp-world',resolved?'resolved':'active','LOWEST SCORE WINS',resolved?'WARP WORLD RESOLVED':'WARP WORLD ACTIVE');
 for(const [i,p] of s.players.entries()){
  const remaining=p.ghostRemaining??0;
  if(r?.ghostBonus?.[i]>0)put(i,'ghost',remaining>0&&s.phase!=='end'?'active':'resolved',s.phase==='end'||remaining===0?'+2 SCORE · RESOLVED':'+2 SCORE · '+count(remaining,'FUTURE ENGAGEMENT'));
  else if(s.phase!=='end'&&remaining>0)put(i,'ghost','active','+2 SCORE · '+count(remaining,'ENGAGEMENT')+' LEFT');
 }
 if(!active&&!resolved&&s.phase!=='end')return rows();
 publicRecorded(s,viewer,put);
 for(const [i,p] of s.players.entries()){
  const id=resolved?r.abilities?.[i]:p.ability;
  if(i===viewer&&p.reconRefunded)put(i,'advanced','refunded','CP RETURNED');
  deploymentStatuses(p,i,id,resolved?r.targets?.[i]:p.target,resolved,put);
  if(['mutation','overclock'].includes(id)&&rows().some(x=>x.actor===i&&x.id===id&&x.state==='active')&&!p.played.includes(resolved?r.targets?.[i]:p.target))put(i,id,'resolved','BOOSTED CARD LEFT THE FIELD · NO BONUS');
  if(active&&p.allInCards?.length)put(i,'all-in','active','+15 POSSIBLE SCORE');
  if(active&&p.shareTheWealth?.drawn?.length)put(1-i,'share-the-wealth','active',count(p.shareTheWealth.drawn.length,'EXTRA CARD')+' DRAWN');
  if(resolved){
   const gain=n(r.details?.[i]?.upgrade)-n(r.ghostBonus?.[i]);
   if(scores.has(id)&&gain>0)put(i,id,'resolved',score(gain));
   else if(['mutation','overclock'].includes(id)&&rows().some(x=>x.actor===i&&x.id===id&&x.state==='active'))put(i,id,'resolved','NO SCORE BONUS');
   if(defenses.has(id)&&n(r.rawDamage?.[i])>0){const total=n(r.blocked?.[i]);put(i,id,'resolved',total+' DAMAGE BLOCKED'+(r.details?.[i]?.signature?.shield?' · TOTAL PROTECTION':''))}
   if(r.allIn?.active?.[i])put(i,'all-in','resolved',r.allIn.failed?.[i]?'MATCH FORFEITED':'+15 SCORE');
   // Own untriggered abilities are identified only at settlement. Enemy choices
   // which never took effect never produce a banner.
   if(i===viewer&&id&&(scores.has(id)||defenses.has(id)||['countermeasure','infiltration'].includes(id))&&!rows().some(x=>x.actor===i&&x.id===id))put(i,id,'missed','NOT TRIGGERED');
  }
 }
 for(const e of s.universalEvents??r?.universalEvents??[])universalEvent(e,put);
 for(const e of s.reconLog??r?.recon??[]){publicEvent({...e,kind:'advanced'},put,resolved,viewer);if(e.recovered)put(1-e.side,'second-chance','resolved','DISCARDED CARD RECOVERED')}
 for(const e of s.sabotageLog??r?.sabotage??[])publicEvent({...e,kind:'systems-sabotage'},put,resolved,viewer);
 for(const e of s.undyingRootsLog??r?.undyingRoots??[])publicEvent({...e,kind:'undying-roots'},put,resolved,viewer);
 for(const e of s.verdDiscardLog??r?.verdDiscard??[])publicEvent(e,put,resolved,viewer);
 for(const e of s.aftonEvents??r?.aftonEvents??[])publicEvent(e,put,resolved,viewer);
 const swap=s.infiltrationSwap??r?.infiltration;if(swap)publicEvent({...swap,kind:'infiltration'},put,resolved,viewer);
 for(const e of s.reactionEvents??r?.reactionEvents??[])if(e.kind?.startsWith('reverse'))publicEvent(e,put,resolved,viewer);
 for(const e of r?.massExtinction??[])publicEvent({...e,kind:'mass-extinction'},put,true,viewer);
 for(const e of r?.shareTheWealth??[])put(1-e.target,'share-the-wealth','resolved',count(e.removed,'CARD')+' REMOVED');
 return rows();
}
export function tableAbilityStatuses(s,viewer){
 const {put,rows}=collector(viewer),resolved=['reveal','finished'].includes(s.phase)&&s.result?.round===s.round;
 if(s.phase!=='command'&&s.universal&&s.players.some(p=>p.ability==='warp-world'&&!p.eliminated)||resolved&&s.result.warp)put(null,'warp-world',resolved?'resolved':'active','LOWEST SCORE WINS',resolved?'WARP WORLD RESOLVED':'WARP WORLD ACTIVE');
 // Command actions take effect privately while players choose; disclose
 // completed effects after all command choices lock. No target identities here.
 if(s.phase!=='command')publicRecorded(s,viewer,put);
 else for(const e of s.cpEffectEvents??[])if(e.actor===viewer&&e.round===s.round)put(e.actor,e.id,e.state,e.detail);
 if(s.phase==='command')return rows();
 for(const p of s.players){
  deploymentStatuses(p,p.id,p.ability,p.boostRank,resolved,put);
  if(['mutation','overclock'].includes(p.ability)&&rows().some(x=>x.actor===p.id&&x.id===p.ability&&x.state==='active')&&(!p.played.includes(p.boostRank)||resolved))put(p.id,p.ability,'resolved',p.played.includes(p.boostRank)?'NO SCORE BONUS':'BOOSTED CARD LEFT THE FIELD · NO BONUS');
  if(p.reserve!=null)put(p.id,'synaptic-network','active','UNIT RESERVED · AWAITING OPPOSING DEPLOYMENT');
 }
 const revealed=['reveal','finished'].includes(s.phase);
 for(const e of s.abilityEvents??[])if(e.round===s.round&&(revealed||e.actor===viewer||e.target===viewer||['fusion','synaptic-network','boomerang','annex','shield-breaker','infiltration','symbiosis'].includes(e.kind))){
  // Tables targeting stays classified. No status includes a target ID.
  publicEvent(e,put,resolved,viewer);
 }
 return rows();
}

// Display only public spending. The true bank remains authoritative for commands.
export function visibleCp(s,p,actor,viewer,statuses){
 if(actor===viewer)return p.cp;
 if(['resolve','end','reveal','finished'].includes(s.phase))return p.cp;
 const spend=p.concealedCommand;
 const masked=spend&&(spend.round===s.round||s.phase==='shop'&&p.pending===spend.id)&&[p.pending,p.ability].includes(spend.id)&&!statuses.some(x=>(x.actor===actor||x.actor===null&&spend.id==="warp-world")&&x.id===spend.id)?spend.cost:0;
 const sabotage=p.concealedSabotage;
 const extra=sabotage&&sabotage.round===s.round&&(p.sabotageArmed||p.sabotage)&&!statuses.some(x=>x.actor===actor&&x.id===sabotage.id)?sabotage.cost:0;
 return p.cp+masked+extra;
}
