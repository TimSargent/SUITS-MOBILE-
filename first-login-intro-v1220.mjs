import {feedbackMenuPreview,FEEDBACK_BUTTON_LABEL,FEEDBACK_SEND_LABEL} from './player-feedback-v1233.mjs?v=1233';
// A presentation only. Demo art is never added to a collection, match or account.
import {humanCard} from './diamonds-collector-v1165.mjs?v=1201';
import {validOwner} from './first-login-intro-state-v1220.mjs';
const card=(rank,faction,{serial=null,foil=false}={})=>{
 const demo=serial?{faction,edition:1,card_count:13,serial,owner_user_id:'intro-preview',foil_positions:foil?[rank===14?1:rank]:[]}:null;
 // Reuse exact live physical-print frame and public art. The illustrative serial
 // is not a real inventory identifier. Remove interactive/ownership attributes.
 return humanCard(rank,faction,'','intro-example',demo).replace('<button ','<div ').replace('</button>','</div>').replace(/\sdisabled(?=\s|>)/,'').replace(/\sdata-collector-(?:id|faction)="[^"]*"/g,'').replace(/\sdata-deck-serial="[^"]*"/g,'').replace(/aria-label="[^"]*"/,'aria-hidden="true"');
};
const group=(className,items)=>'<div class="'+className+'" aria-hidden="true">'+items.map(([rank,faction,opts])=>card(rank,faction,opts)).join('')+'</div>';
const panel=(body,klass='')=>'<div class="intro-panel '+klass+'">'+body+'</div>';
const slide=[
 {section:'Collectible card game',title:['Every card has','a story'],visual:()=>panel(group('intro-fan',[[12,'Verd',{serial:99991}],[13,'Diamonds',{serial:99993}],[13,'Boffin',{serial:99992}]] )+'<small class="intro-legend">Example collectible cards</small>','intro-collector'),copy:['SUITS is a collectible card game. Every card is individually serialized, making it uniquely yours.','Build your collection, inspect other players’ cards, and trade with them.']},
 {section:'Gameplay',title:['Every move','matters'],visual:()=>panel('<div class="intro-hud"><div><b class="intro-verd">♣ Verd</b><small>OPPONENT</small></div><strong>22</strong></div>'+group('intro-engagement-cards',[[7,'Verd'],[9,'Verd'],[6,'Verd']])+'<div class="intro-engagement-divider">ENGAGEMENT</div>'+group('intro-engagement-cards',[[3,'Diamonds'],[10,'Diamonds'],[14,'Diamonds']])+'<div class="intro-hud"><div><b class="intro-diamonds">♦ Diamonds</b><small>YOU</small></div><strong>24</strong></div>','intro-battle'),copy:['Poker-style strategy. Blackjack-style card values. Ability-driven combat.','Choose your faction and customize a unique deck that plays your way.']},
 {section:'Multiplayer',title:['Play with','friends'],visual:()=>'<div class="intro-modes">'+[
  [group('intro-mode-cards intro-duel',[[13,'Diamonds'],[12,'Verd']]),'Warfare','Challenge friends or other players in 1v1 PvP.','Social · Ranked'],
  [group('intro-mode-cards intro-table',[[13,'Boffin'],[13,'Afton Down'],[13,'Verd']]),'Tables','Enter free-for-all battles with 2–5 players.',''],
  ['<div class="intro-stratos"><strong>STRATOS</strong><small>RAID BOSS</small></div>','Raids','Team up to battle a powerful STRATOS boss.','Coming soon']
 ].map(([art,name,description,tag])=>panel(art+'<div><h3>'+name+'</h3><p>'+description+'</p>'+(tag?'<small class="intro-mode-tag '+(name==='Raids'?'soon':'')+'">'+tag+'</small>':'')+'</div>','intro-mode')).join('')+'</div><div class="intro-callout intro-xp-callout"><h3>Earn XP faster</h3><strong>3X performance XP</strong><p>Eligible Warfare and Tables matches earn 3× standard performance XP.</p></div>',copy:[]},
 {section:'Experience points',title:['Earn your','experience'],visual:()=>panel('<div class="intro-split">'+group('intro-solo-card',[[13,'Afton Down',{serial:99994}]])+'<div class="intro-flow">'+[['Play matches','Career or online'],['XP','Earn experience'],['CP abilities','Qualify to unlock']].map(([a,b])=>'<div><h3>'+a+'</h3><p>'+b+'</p></div>').join('')+'</div></div><small class="intro-legend">XP qualifies you for abilities</small>','intro-progression'),copy:['Earn XP in Career or online matches. Build your rank and use XP to qualify for CP abilities.','Progress faster in Warfare and Tables, unlocking more options to customize your deck.']},
 {section:'Command points',title:['Command your','battlefield'],visual:()=>panel('<div class="intro-hud"><div><b class="intro-diamonds">♦ Diamonds</b><small>COMMAND POINTS</small></div><strong class="intro-green">5 CP</strong></div><div class="intro-split">'+group('intro-solo-card',[[12,'Diamonds',{serial:99995}]])+'<div class="intro-ability"><small>Equipped ability</small><div><b>Fortification</b><strong>3 CP</strong><p>Absorb 3 damage.</p></div><span class="intro-ability-demo">Activate</span></div></div><small class="intro-legend">Example combat ability</small>','intro-command'),copy:['Equip CP abilities in your deck to suit your strategy.','Earn CP during combat. Spend those points to activate your abilities, or save them for the right moment.']},
 {section:'Alloys',title:['Build your','collection'],visual:()=>panel(group('intro-pair',[[13,'Boffin',{serial:99996}],[14,'Verd',{serial:99997,foil:true}]])+'<small class="intro-legend">Standard card · Foil card</small>','intro-alloy'),copy:['Alloys will let you expand your collection with card packs, special editions, and cosmetic rewards.'],after:'<div class="intro-callout intro-free"><h3>SUITS is not<br>pay-to-play</h3><p>No purchase is required to play core matches.</p></div>'},
 {section:'Playtest',title:['Thank you,','playtester'],visual:()=>panel(group('intro-pair',[[13,'Boffin'],[12,'Verd']])+'<small class="intro-legend">Help shape the future of SUITS</small>','intro-collector'),copy:['Thank you for being part of the SUITS playtest. You’re helping us build this game from the ground up.'],after:'<div class="intro-callout intro-rewards"><h3>Playtester rewards</h3><p>As SUITS grows, playtesters will receive:</p><ul><li><b>Special edition card art</b><span>Created by real artists.</span></li><li><b>Exclusive CP abilities</b><span>Available only to playtesters.</span></li></ul></div>'},
 {section:'Feedback',title:['Your feedback','matters'],visual:()=>panel(feedbackMenuPreview(),'intro-feedback'),copy:['On the main menu, select Play. Tap '+FEEDBACK_BUTTON_LABEL+' beside the Play heading.','Choose a category, enter a title and details, then tap '+FEEDBACK_SEND_LABEL+'. Your report goes directly to the SUITS developers.']}
];
export const INTRO_COUNT=slide.length;
export function introPage(index){return slide[index]??null}
export function mountFirstLoginIntro({dialog,onFinish=()=>{},onTrain=()=>{}}){
 let step=0,owner=null,returnFocus=null;
 const body=dialog.querySelector('.intro-body'),progress=dialog.querySelector('.intro-track'),counter=dialog.querySelector('.intro-count'),section=dialog.querySelector('.intro-section'),next=dialog.querySelector('[data-intro-next]'),back=dialog.querySelector('[data-intro-back]'),skip=dialog.querySelector('[data-intro-skip]');
 function render(){
  const item=slide[step];dialog.dataset.step=String(step+1);
  progress.innerHTML=slide.map((_,i)=>'<span class="'+(i===step?'current':i<step?'past':'')+'"></span>').join('');
  counter.textContent=(step+1)+' / '+slide.length;section.textContent=item.section;
  body.innerHTML='<h2 id="suits-intro-title" tabindex="-1">'+item.title.join('<br>')+'</h2>'+item.visual()+item.copy.map((p,i)=>'<p class="intro-copy '+(i?'intro-copy-muted':'')+'">'+p+'</p>').join('')+(item.after||'');
  body.scrollTop=0;back.hidden=step===0;next.textContent=step===slide.length-1?'Begin training':'Continue';
  body.querySelector('h2').focus({preventScroll:true});
 }
 function close({finished=false,train=false}={}){
  if(!dialog.open)return;
  const uid=owner;owner=null;dialog.close();
  if(finished)onFinish(uid);
  if(train)onTrain(uid);else if(returnFocus?.isConnected)returnFocus.focus({preventScroll:true});
  returnFocus=null;
 }
 next.addEventListener('click',()=>{if(!dialog.open)return;if(step===slide.length-1)close({finished:true,train:true});else{step++;render()}});
 back.addEventListener('click',()=>{if(dialog.open&&step>0){step--;render()}});
 skip.addEventListener('click',()=>close({finished:true}));
 dialog.addEventListener('cancel',e=>{e.preventDefault();close({finished:true})});
 return {open(uid){if(!validOwner(uid)||dialog.open)return false;step=0;owner=uid;returnFocus=document.activeElement;dialog.showModal();render();return true},close:()=>close(),get openOwner(){return owner},get step(){return step}};
}
