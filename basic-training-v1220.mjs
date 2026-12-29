// Scripted, local-only practice. Uses the same engine and ordinary human decks
// as Career; no CP, account inventory, telemetry, rewards, or live opponents.
import {start, play, next, ready, beginCommand, standardRules} from './suits-core.mjs';
const rng=()=>0.42;
const OPENING=[[3,10,14,2,11],[7,9,6,10,8]];
const DRAW=[[13,5,4],[4,12,13]];
const GUIDED=[3,10,14];
const ENEMY=[[7,9,6],[10,8,4]];
export function createBasicTraining(){
 const state=start(['Diamonds','Verd'],{...standardRules(),rounds:2,income:0,abilityAccess:[[],[]],deckAbilities:[[],[]],universal:false,combatReactions:false,fullOffensive:false,allIn:false,signatureCombos:false},rng);
 state.leader=state.turn=0;
 state.players.forEach((p,i)=>{
  p.hand=[...OPENING[i]];
  p.deck=Array.from({length:13},(_,j)=>j+2).filter(r=>!p.hand.includes(r)&&!DRAW[i].includes(r)).concat([...DRAW[i]].reverse());
 });
 return {state,stage:'intro-goal'};
}
export function guidedRank(t){return t.stage==='play'&&t.state.round===1&&t.state.turn===0?GUIDED[t.state.players[0].played.length]:null}
export function canTrainPlay(t,r){
 const s=t.state,required=guidedRank(t);
 return t.stage==='play'&&s.phase==='play'&&s.turn===0&&s.players[0].hand.includes(r)&&(required==null||required===r);
}
function settleStage(t){if(['resolve','end'].includes(t.state.phase))t.stage='result'}
export function trainPlay(t,r){
 if(!canTrainPlay(t,r)||!play(t.state,0,r,rng))return false;
 settleStage(t);return true;
}
export function trainEnemy(t){
 const s=t.state;if(t.stage!=='play'||s.phase!=='play'||s.turn!==1)return null;
 const r=ENEMY[s.round-1][s.players[1].played.length];
 if(!play(s,1,r,rng))throw Error('Training opponent could not deploy');
 settleStage(t);return r;
}
export function trainContinue(t){
 const s=t.state;
 if(t.stage==='intro-goal'){t.stage='intro-cards';return true}
 if(t.stage==='intro-cards'||t.stage==='refill'){t.stage='play';return true}
 if(t.stage==='result'){
  if(s.phase==='end'){t.stage='done';return true}
  if(s.phase!=='resolve'||!beginCommand(s)||!next(s,rng)||!ready(s,rng))throw Error('Training refill failed');
  t.stage='refill';return true;
 }
 return false;
}
export function trainingCoach(t){
 const s=t.state,p=s.players[0];
 switch(t.stage){
 case 'intro-goal':return {title:'Your objective',copy:'Start at 15 HP. Win by reducing the enemy to 0 HP or having more HP after 5 engagements.',button:'Next'};
 case 'intro-cards':return {title:'Know your hand',copy:'Draw 5 cards. 2–10 score their number, J/Q/K score 10, Ace scores 11. Take turns playing 3 cards each.',button:'Begin'};
 case 'play':
  if(s.turn===1)return {title:'Opponent’s turn',copy:'Watch the opponent fill their battlefield slots.'};
  if(s.round===1){
   return [{title:'1 · Open with the 3',copy:'Diamonds earns +3 if its opening rank is lower. Tap the outlined 3.'},{title:'2 · Deploy the 10',copy:'Your first card stays deployed. Tap the 10 to add ten more points.'},{title:'3 · Finish with the Ace',copy:'The Ace is worth 11. Tap it to complete your third deployment.'}][p.played.length];
  }
  return {title:'Your turn · '+(p.played.length+1)+' of 3',copy:p.played.length===0?'The opponent leads. Choose any card; remember the Diamonds opening bonus.':'Choose any card. Compare deployed points and save cards for later.'};
 case 'result':{
  const {scores,details,damage}=s.result,m=Math.abs(scores[0]-scores[1]),winner=scores[0]>scores[1]?'You win the engagement':scores[0]<scores[1]?'Opponent wins the engagement':'Engagement tied';
  return {title:winner+' · '+scores[0]+'–'+scores[1],copy:'You: '+details[0].base+' card points + '+details[0].faction+' faction bonus. Opponent: '+details[1].base+' + '+details[1].faction+'. '+(m===0?'Equal scores deal no damage.':m+'-point difference → '+damage[scores[0]>scores[1]?1:0]+' HP lost by '+(scores[0]>scores[1]?'opponent.':'you.')),button:s.phase==='end'?'Finish lesson':'Draw next hand'};
 }
 case 'refill':return {title:'Refill to five',copy:'Keep your 2 unused cards. Discard the 3 deployed cards and draw 3 new ones. This basic drill skips CP. After each engagement (except the final one), players normally earn 5 CP, regardless of who wins.',button:'Play'};
 case 'done':return {title:'Basic training complete',copy:'You played two engagements. A full match lasts up to five, with alternating leaders. Reach 0 HP to lose; otherwise higher HP wins.',button:'Return'};
 }
 return {title:'Training',copy:''};
}
