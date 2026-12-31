// Presentation-only helpers. Authoritative game rules and deck entitlement stay in existing controllers.
export function preparationHp(value){return Math.max(1,Math.min(100,Math.round(String(value).trim()!==''&&Number.isFinite(Number(value))?Number(value):15)))}
export function preparationSummary({opponent,difficulty,tier,hp}){
 const life=preparationHp(hp),alien=opponent==='Alien Collective';
 const label=alien?({scout:'Scout',swarm:'Swarm',invasion:'Invasion',extinction:'Extinction'}[tier]||'Scout'):({recruit:'Recruit',veteran:'Veteran',overpowered:'STRATOS'}[difficulty]||'Recruit');
 return {life,practice:life!==15,opponent:opponent==='random'?'Random faction':opponent,difficulty:label};
}
export function tableReadiness(seats,capacity,outgoing=0){
 const ready=seats.filter(p=>p.active&&p.ready&&p.faction).length,total=seats.length;
 return {ready,total,empty:Math.max(0,capacity-total),pending:outgoing,canStart:total>=2&&ready===total};
}
export function rankedDeckNotice(mode,activeFaction,selectedFaction,humanFactions){
 if(mode!=='ranked')return '';
 return activeFaction&&!humanFactions.includes(activeFaction)?'Ranked requires a human faction. '+(selectedFaction?'Selected '+selectedFaction+' instead; review your deck before challenging.':'Choose an eligible deck.'):'Only human factions are eligible. Skill rating may change.';
}
export function installSoloPreparation({doc=document,brief,roles,factionColor,syncDifficulty}){
 const $=id=>doc.getElementById(id),node=(tag,cls,text)=>{const n=doc.createElement(tag);if(cls)n.className=cls;if(text)n.textContent=text;return n;};
 const setup=$('setup'),screen=setup.querySelector('.setup-screen'),deck=$('solo-deck-choice').closest('.setup-field'),f=$('f'),e=$('e'),style=$('style'),hp=$('hp'),tier=$('alien-tier');
 const opponent=e.closest('.setup-field'),difficulty=style.closest('.setup-field'),threat=$('alien-brief'),hpField=hp.closest('.setup-field'),launch=screen.querySelector('.setup-launch');
 deck.classList.add('prep-deck');deck.querySelector('.v1182-loadout-help').hidden=true;$('setup-intro').hidden=true;
 // Label, emblem and existing picker all refer to the same authoritative deck.
 const lock=node('small','prep-lock');lock.hidden=true;deck.append(lock);const emblem=$('selected-faction-icon');deck.querySelector('label').prepend(emblem);
 const primary=node('div','prep-options');primary.id='prep-primary-options';
 const summary=node('div','prep-match-summary');summary.id='prep-match-summary';summary.setAttribute('aria-live','polite');
 const opponentLine=node('div','prep-opponent-summary');opponentLine.id='prep-opponent-summary';
 const hpLine=node('div','prep-meta');const hpText=node('span'),xpText=node('strong');hpLine.append(hpText,xpText);summary.append(opponentLine,hpLine);
 const advanced=node('details','prep-disclosure v11-match-settings');advanced.id='v11-match-settings-panel';advanced.append(node('summary','release-toggle','Advanced settings'));
 const advancedBody=node('div','prep-options');advanced.append(advancedBody);
 const briefing=node('details','prep-disclosure v1182-faction-brief');const heading=node('summary',null,'Faction briefing');briefing.append(heading);
 const own=node('div','prep-brief');const ownTitle=node('strong'),ownText=node('p','v11-brief');own.append(ownTitle,ownText);
 const enemy=node('div','prep-brief');const enemyTitle=node('strong'),enemyText=node('p');enemy.append(enemyTitle,enemyText);
 briefing.append(own,...['player-alien-brief','all-in-brief','signature-brief','infiltration-brief','predator-brief','new-race-brief','mimic-brief'].map($),enemy);
 deck.after(primary,summary);launch.after(advanced,briefing);
 hpField.querySelector('small').textContent='15 HP earns progression. Other HP settings are practice.';
 function sync(){
  const mode=$('mode').value,career=mode==='career',info=preparationSummary({opponent:e.value,difficulty:style.value,tier:tier.value,hp:hp.value});
  if(career){if(opponent.parentElement!==advancedBody)advancedBody.prepend(opponent,difficulty,threat);primary.hidden=true;opponentLine.hidden=false;}
  else{if(opponent.parentElement!==primary)primary.append(opponent,difficulty,threat);primary.hidden=false;opponentLine.hidden=true;}
  if(hpField.parentElement!==advancedBody)advancedBody.append(hpField);
  opponentLine.textContent='STRATOS · '+info.opponent+' · '+info.difficulty;
  hpText.textContent=info.life+' HP · AI opponent';xpText.textContent=info.practice?'Practice · No XP':'XP enabled';xpText.dataset.practice=String(info.practice);
  const ownF=f.value;ownTitle.textContent='Your faction · '+ownF;ownText.textContent=brief[ownF]||'';own.style.setProperty('--choice-color',factionColor(ownF));heading.textContent='Faction briefing';
  enemy.hidden=e.value==='random'||e.value===ownF;enemyTitle.textContent='Opponent · '+e.value;enemyText.textContent=brief[e.value]||'';
  // Collective's expanded player brief already describes its core deployment rules.
  ownText.hidden=ownF==='Alien Collective';if(e.value==='Alien Collective'&&ownF!=='Alien Collective')enemyText.textContent='Three Drones grant an extra deployment; Queen draws and grants another deployment. Two Demons reduce your CP award.';
  enemyText.hidden=false;
 }
 for(const control of [f,e,style,tier,hp]){control.addEventListener('change',sync);control.addEventListener('input',sync)}
 const open=(mode)=>{advanced.open=false;briefing.open=false;syncDifficulty();sync();const picker=deck.querySelector('select');lock.hidden=!picker||![...picker.options].some(o=>o.disabled&&o.textContent.includes('Crystalline'));lock.textContent=lock.hidden?'':picker.title};
 sync();return {sync,open};
}
