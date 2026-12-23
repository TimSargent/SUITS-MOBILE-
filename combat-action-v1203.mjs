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

// Shared lifetime for every combat announcement. The fade occupies part of
// the existing display time, rather than adding another pause to gameplay.
// Navigation cancellation is immediate and never advances the story queue.
export const ACTION_FADE_OUT_MS=320;
export function showActionScene(scene,{document:doc,motion=true,hold,onComplete=()=>{}}){
  let phase='showing',timer;
  const finish=()=>{if(phase==='finished')return;phase='finished';clearTimeout(timer);scene.remove();onComplete()};
  const dismiss=()=>{
    if(phase!=='showing')return;
    clearTimeout(timer);
    if(!motion){finish();return}
    phase='leaving';
    // A very early Continue tap should fade from the current entrance opacity.
    const opacity=doc.defaultView?.getComputedStyle(scene).opacity;
    if(opacity!=null)scene.style.setProperty('--action-exit-opacity',opacity);
    scene.dataset.phase='leaving';
    timer=setTimeout(finish,ACTION_FADE_OUT_MS);
  };
  scene.dataset.phase=motion?'entering':'showing';
  // Align with the engagement line when the live battlefield is present.
  // A fixed anchor leaves both card rows at their original dimensions.
  const divider=doc.querySelector?.('#game .arena :is(.arena-divider,.fx-score), #board .arena :is(.arena-divider,.fx-score), .table-battle .arena .arena-divider');
  const bounds=divider?.getBoundingClientRect();
  if(scene.style){
    const height=doc.defaultView?.innerHeight||0;
    if(height>0)scene.style.setProperty('--action-anchor-y',(bounds&&bounds.height>0?Math.min(height-62,Math.max(62,bounds.top+bounds.height/2)):Math.min(140,height*.20))+'px');
  }
  doc.body.append(scene);
  // Commit the transparent entrance state before starting the transition.
  // Safari/WebKit can defer a dynamically inserted CSS keyframe until the
  // next compositing update; a style flush makes the fade deterministic.
  if(motion){scene.getBoundingClientRect?.();doc.defaultView?.getComputedStyle(scene).opacity;scene.dataset.phase='showing'}
  timer=setTimeout(dismiss,Math.max(0,hold-(motion?ACTION_FADE_OUT_MS:0)));
  return {dismiss,cancel:()=>{if(phase==='finished')return;phase='finished';clearTimeout(timer);scene.remove()}};
}

// Mount a short, non-interactive scene outside the battle renderer so that
// repainting the board cannot reset it. The caller owns combat/clock locking.
export function mountReactionAction(story,{motion=true,accent,document:doc=globalThis.document,onComplete=()=>{}}={}){
  const scene=doc.createElement('div');scene.className='combat-action-scene';scene.dataset.kind=story.kind;scene.dataset.side=String(story.side);
  if(accent&&scene.style)scene.style.setProperty('--accent',accent);scene.dataset.motion=motion?'on':'off';scene.dataset.removed=String(story.removed);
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
  add(to,'small','combat-action-label',story.targetLabel);add(to,'strong','combat-action-number',story.targetValue);
  add(panel,'p','combat-action-outcome',story.outcome);
  add(panel,'p','combat-action-bank',(story.side===0?'Your':'Enemy')+' CP: '+story.cpBefore+' → '+story.cpAfter);
  return showActionScene(scene,{document:doc,motion,hold:motion?1450:900,onComplete}).cancel;
}
