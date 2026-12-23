// Presentation only: derive the story from the authoritative reaction event,
// never infer an outcome from the cards left on the field after resolution.
export function reactionStory(event, cpBefore, label=String) {
  if(!event || !['ghost','reverse-card','reverse-hp'].includes(event.kind))return null;
  const ghost=event.kind==='ghost', card=event.kind==='reverse-card', cost=ghost?2:4;
  const side=event.side===0?'Your':'Enemy';
  const source=event.source==='boomerang'?'Boomerang':'Systems Sabotage';
  const hpTarget=event.side===0?'Enemy':'Your',settled=Number.isFinite(event.damage);
  return {
    kind:event.kind, side:event.side, title:side+' '+(ghost?'Ghost':'Reverse'),
    cost, cpBefore, cpAfter:cpBefore-cost,
    trigger:source+' removed '+(event.side===0?'your':'their')+' '+label(event.rank),
    sourceRank:label(event.rank), sourcePoints:event.points,
    targetLabel:ghost?'Score bonus':card?(event.side===0?'Enemy':'Your')+' '+label(event.targetRank):hpTarget+' HP · '+(settled?'actual':'up to'),
    targetValue:ghost?'+2':card?event.before+' → '+event.after:settled?(event.damage?'−'+event.damage:'0'):'−'+event.amount,
    outcome:ghost?'This engagement + next two':card?(event.after===0?'Removed · no replacement':'Combat value reduced'):settled?(event.damage===0?'No additional HP lost · target already defeated':event.damage+' HP applied of '+event.amount+' potential'):'Up to '+event.amount+' direct damage at resolution · capped by remaining HP',
    removed:card&&event.after===0
  };
}

// Mount a short, non-interactive scene outside the battle renderer so that
// repainting the board cannot reset it. The caller owns combat/clock locking.
export function mountReactionAction(story,{targetCard='',motion=true,document:doc=globalThis.document,onComplete=()=>{}}={}){
  const scene=doc.createElement('div');scene.className='combat-action-scene';scene.dataset.kind=story.kind;scene.dataset.side=String(story.side);
  scene.dataset.motion=motion?'on':'off';scene.dataset.removed=String(story.removed);
  scene.setAttribute('role','status');scene.setAttribute('aria-live','polite');scene.setAttribute('aria-atomic','true');
  const add=(parent,tag,cls,content)=>{const e=doc.createElement(tag);if(cls)e.className=cls;if(content!==undefined)e.textContent=content;parent.append(e);return e};
  const panel=add(scene,'div','combat-action-panel');
  const head=add(panel,'div','combat-action-head');add(head,'h2','combat-action-title',story.title+' activated');add(head,'span','combat-action-cost','−'+story.cost+' CP');
  add(panel,'p','combat-action-trigger',story.trigger);
  const transfer=add(panel,'div','combat-action-transfer');
  const from=add(transfer,'div','combat-action-node combat-action-source');
  add(from,'small','combat-action-label','Removed '+story.sourceRank);add(from,'strong','combat-action-number',String(story.sourcePoints));add(from,'small','combat-action-label','Combat points');
  const path=add(transfer,'div','combat-action-path','→');path.setAttribute('aria-hidden','true');
  const to=add(transfer,'div','combat-action-node combat-action-target');
  if(targetCard){const picture=add(to,'div','combat-action-card');picture.innerHTML=targetCard;picture.setAttribute('aria-hidden','true');picture.querySelectorAll('button').forEach(b=>{b.disabled=true;b.tabIndex=-1;});}
  add(to,'small','combat-action-label',story.targetLabel);add(to,'strong','combat-action-number',story.targetValue);
  add(panel,'p','combat-action-outcome',story.outcome);
  add(panel,'p','combat-action-bank',(story.side===0?'Your':'Enemy')+' CP: '+story.cpBefore+' → '+story.cpAfter);
  doc.body.append(scene);
  let complete=false;
  const timer=setTimeout(()=>{if(complete)return;complete=true;scene.remove();onComplete()},motion?1450:900);
  return ()=>{if(complete)return;complete=true;clearTimeout(timer);scene.remove()};
}
