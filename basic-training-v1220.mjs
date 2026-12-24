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
 const s=t.state,p=s.players[0],e=s.players[1];
 switch(t.stage){
 case 'intro-goal':return {title:'Your objective',copy:'Start with 15 HP. Reduce your opponent to 0 HP, or finish a standard five-engagement match with more HP.',button:'Next'};
 case 'intro-cards':return {title:'Know your hand',copy:'Draw five cards. Number cards score their number, J, Q and K score 10, and Ace scores 11. Take turns playing three cards each.',button:'Begin engagement'};
 case 'play':
  if(s.turn===1)return {title:'Opponent’s turn',copy:'Watch their deployment. The three open slots on each side are your battlefield.'};
  if(s.round===1){
   return [{title:'1 · Open with the 3',copy:'Diamonds gets +3 if its opening rank is lower than the opponent’s. Tap the outlined card.'},{title:'2 · Deploy the 10',copy:'Your first card stays deployed. Tap the 10 to add ten more points.'},{title:'3 · Finish with the Ace',copy:'The Ace is worth 11. Tap it to complete your third deployment.'}][p.played.length];
  }
  return {title:'Your turn · '+(p.played.length+1)+' of 3',copy:p.played.length===0?'The opponent leads this time. Choose any card; remember how Diamonds earns its opening bonus.':'Choose any remaining card. Compare deployed points and save cards if you can.'};
 case 'result':{
  const {scores,details,damage}=s.result,m=Math.abs(scores[0]-scores[1]),winner=scores[0]>scores[1]?'You win the engagement':scores[0]<scores[1]?'Opponent wins the engagement':'Engagement tied';
  return {title:winner+' · '+scores[0]+'–'+scores[1],copy:'You: '+details[0].base+' card points + '+details[0].faction+' faction bonus. Opponent: '+details[1].base+' + '+details[1].faction+'. '+(m===0?'Equal scores deal no damage.':m+'-point difference → '+damage[scores[0]>scores[1]?1:0]+' HP lost by '+(scores[0]>scores[1]?'opponent.':'you.')),button:s.phase==='end'?'Finish lesson':'Draw next hand'};
 }
 case 'refill':return {title:'Refill to five',copy:'Your two unused cards stay in hand. Three new cards replace those you deployed; played cards go to your discard pile.',button:'Your turn to practice'};
 case 'done':return {title:'Basic training complete',copy:'You played two engagements. In a standard match, alternate who leads and continue for up to five engagements; 0 HP ends it early. Replay this lesson anytime.',button:'Back to Training Academy'};
 }
 return {title:'Training',copy:''};
}
