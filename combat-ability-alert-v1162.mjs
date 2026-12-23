import {printed,tagged,zombie} from './universal-abilities-v1155.mjs?v=1156';
const names={'boomerang':'Boomerang','annex':'Annex','shield-breaker':'Shield Breaker'};
const escape=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function abilityName(kind){return names[kind]||'Universal ability'}
export function pendingAlert(kind,mine){return {title:(mine?'YOUR ':'ENEMY ')+(kind?abilityName(kind).toUpperCase():'ABILITY')+' ACTIVATING',detail:mine?(kind==='annex'?'Choose one card from each battlefield to exchange.':'Choose an enemy card to affect.'):'Opponent is selecting a target. Combat will resume once the ability resolves.',tone:mine?'own':'enemy'}}
export function combatAlerts(events,viewer,{label=String,replace=false,opponentReplace=true,turn=false}={}){
 return (events||[]).filter(e=>names[e.kind]).map(e=>{
  const mine=(e.actor??e.side)===viewer,target=e.target===viewer,card=label(printed(e.rank)),other=label(printed(e.other));
  let detail='',prompt='';
  if(e.miss)detail='No eligible target. The ability did not activate.';
  else if(e.kind==='boomerang'){
   const exiled=zombie(e.rank);
   detail=mine?'You '+(exiled?'exiled the enemy’s ':'returned the enemy’s ')+card+(exiled?' (Zombify).':' to their hand.'):target?'Your '+card+(exiled?' was exiled (Zombify).':' returned to your hand. It cannot be played again this engagement.'):'A deployed '+card+' was removed from the battlefield.';
   if(target&&replace)prompt=turn?'DEPLOY A DIFFERENT CARD TO CONTINUE':'REPLACEMENT REQUIRED · Wait for your turn.';
   else if(mine&&opponentReplace)prompt='Opponent may deploy a replacement.';
  }else if(e.kind==='annex')detail=mine?'Your '+card+' was exchanged for the enemy’s '+other+'.':target?'Your '+other+' was exchanged for the enemy’s '+card+'.':'Two deployed cards changed ownership.';
  else detail=(target?'Your ':mine?'Enemy ':'The ')+card+' attack was reduced'+(Number.isFinite(e.before)&&Number.isFinite(e.after)?' from '+e.before+' to '+e.after+' ('+(e.before-e.after)+' fewer card points)':'')+' and the card was exiled after scoring.';
  return {title:(mine?'YOUR ':target?'ENEMY ':'')+abilityName(e.kind).toUpperCase()+(e.miss?' · NO TARGET':' ACTIVATED'),detail,prompt,tone:mine?'own':'enemy'};
 });
}
export function alertsMarkup(alerts){return alerts.map(a=>'<aside class="combat-ability-alert" data-tone="'+escape(a.tone)+'" role="status" aria-live="polite"><strong>'+escape(a.title)+'</strong><span>'+escape(a.detail)+'</span>'+(a.prompt?'<b class="combat-ability-next">'+escape(a.prompt)+'</b>':'')+'</aside>').join('')}
// Older Warfare servers omit live universal events. Confirm a return only with a
// removed deployment and newly returned tagged card, or a universal reaction transition.
export function observedUniversal(old,next,viewer){
 if(!old||old.round!==next.round||next.phase!=='play'||!old.players||!next.players)return [];
 const result=[];
 for(let i=0;i<2;i++){
  const a=old.players[i],b=next.players[i];if(!a||!b||a.played.length!==b.played.length+1)continue;
  const remaining=[...b.played],removed=a.played.filter(r=>{const k=remaining.indexOf(r);if(k<0)return true;remaining.splice(k,1);return false});
  if(removed.length!==1)continue;
  const r=removed[0],returned=i===viewer&&b.hand?.some(x=>tagged(x)&&printed(x)===printed(r)&&!a.hand?.includes(x));
  const known=old.clock?.stage==='universal'&&(old.universalReaction?.kind==='boomerang'||old.turn===1-i);
  if(returned||known)result.push({kind:'boomerang',side:1-i,target:i,rank:r});
 }
 return result;
}

