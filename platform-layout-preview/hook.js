// Injected by the screenshot server only, never loaded by SUITS.
(()=>{
 const previewKind=new URL(location.href).searchParams.get('platformPreview');
 if(!previewKind)return;
 const loadout=['retreat','shield','recall','ghost','reverse'];
 home=true;clearTimeout(timer);epoch++;basicTraining=null;soloClock.clear();
 s=start(['Diamonds','Verd'],{...standardRules(),life:15,rounds:5,universal:true,combatReactions:true,abilityAccess:[loadout,[]],deckAbilities:[loadout,[]]},()=>.42);
 s.round=3;s.phase='play';s.turn=0;s.leader=0;fx=null;banner=false;drawing=false;lastPlayed=null;shopChoice=null;
 const [a,b]=s.players;
 Object.assign(a,{played:[13,9],hand:[14,11,4],life:11,cp:8,discard:[2,3,5,6,7,8],deck:[10,12]});
 Object.assign(b,{played:[12,8],hand:[14,10,11],life:10,cp:5,discard:[2,3,4,5,6,7],deck:[9,13]});
 // No real account, ownership or card identities are accessed.
 matchCards=[];profile.nickname='Commander';
 document.body.classList.add('suits-v11');delete document.body.dataset.tutorial;
 document.body.dataset.screen='combat';document.body.dataset.platformPreview=previewKind;
 document.documentElement.style.setProperty('--accent',factionColor(a.faction));document.documentElement.style.setProperty('--neon',factionColor(a.faction));
 $('home').hidden=true;$('rules').hidden=true;$('game').hidden=false;$('home-back').hidden=false;$('home-back').textContent='Exit';
 const top='<div class="row combat-round-line"><small class="combat-mode-label">CAREER</small><b>ROUND 3 / 5</b><span class="turn-chip live">Your turn</span></div>'+phaseTracker(3)+'<div class="combat-advisor-line"><button type="button" class="stratos-inline-toggle" data-advisor-toggle aria-pressed="false">'+aiMark+' · OFF</button></div><div class="shared-phase-clock"><span>COMBAT</span><strong>00:42</strong></div>';
 const hand='<div class="panel hand"><h2>Your hand · '+a.hand.length+' cards</h2><div class="cards">'+a.hand.map(r=>card(r,a.faction,'play:'+r)).join('')+'</div></div>';
 paintBattle($('game'),top+combatTable(a,b,'<span>ENGAGEMENT</span>',hand));
 // The reference state has STRATOS switched off.
 $('game').querySelectorAll('.v11-advice').forEach(el=>el.remove());
 $('stat-0').querySelectorAll('.v11-hud-name small').forEach(el=>{if(el.textContent.includes('Commander'))el.textContent='Commander'});
 if(['desktop','handheld'].includes(previewKind)){
  const sides=$('game').querySelectorAll('.arena-side');
  sides[0].prepend($('stat-1'));
  sides[1].prepend($('stat-0'));
 }
 const abilities=catalog('Diamonds').filter(x=>loadout.includes(x.id)).sort((x,y)=>loadout.indexOf(x.id)-loadout.indexOf(y.id));
 const entry=x=>'<div class="preview-ability"><div><b>'+esc(x.name)+'</b><strong>'+x.cost+' <small>CP</small></strong></div><p>'+esc(deckAbilityDescription(x.id))+'</p></div>';
 const arsenal='<aside class="preview-arsenal panel"><div class="preview-panel-heading"><h2>Equipped abilities</h2><strong>8 CP</strong></div><div class="preview-section-label">COMMAND · NEXT ROUND</div>'+abilities.filter(x=>!['ghost','reverse'].includes(x.id)).map(entry).join('')+'<div class="preview-section-label">COMBAT REACTIONS</div>'+abilities.filter(x=>['ghost','reverse'].includes(x.id)).map(entry).join('')+'<p class="preview-note">Reactions become available when triggered.</p></aside>';
 const history='<aside class="preview-history panel"><h2>Engagements</h2><div class="preview-match-row"><span>01</span><div><b>27 — 22</b><small>Verd −5 HP</small></div><em class="preview-win">WIN</em></div><div class="preview-match-row"><span>02</span><div><b>22 — 26</b><small>Diamonds −4 HP</small></div><em class="preview-loss">LOSS</em></div><div class="preview-match-row preview-current"><span>03</span><div><b>In progress</b><small>2 of 3 cards deployed</small></div><em>LIVE</em></div><div class="preview-match-row preview-future"><span>04</span><div>Upcoming</div></div><div class="preview-match-row preview-future"><span>05</span><div>Upcoming</div></div><div class="preview-score"><h2>Current deployment</h2><div><span>Diamonds</span><b>19</b></div><div><span>Verd</span><b>18</b></div><small>Final bonuses resolve after deployment.</small></div></aside>';
 $('game').querySelector('.table-layout').insertAdjacentHTML('beforeend',arsenal+history);
 if(previewKind==='handheld'){
  $('game').insertAdjacentHTML('beforeend','<div class="preview-controller"><span><i>◀ ▶</i> Select card</span><span><i>A</i> Deploy</span><span><i>LB</i> Inspect</span><span><i>B</i> Back</span></div>');
  $('game').querySelector('.hand .cards .card').classList.add('preview-controller-focus');
 }
 if(previewKind==='compact') $('game').querySelector('.hand h2').insertAdjacentHTML('beforeend','<span class="preview-compact-hint">Tap a card to deploy</span>');
 window.suitsLaunchReady();window.platformPreviewReady=true;
})();
