import {aiMark} from './stratos-brand-v1107.mjs';
import {mountCommandCenter,commandItems} from './command-center-v1115.mjs?v=1232';
import {difficultyMultiplier} from './progression-v1104.mjs?v=1158';
import {intelAdvice,retainIntelToast} from './boffin-intel-v1115.mjs';
import {factionColor} from './battle-ui-v1029.mjs';
import {factionEmblem} from './faction-emblems-v1113.mjs';
import {displayFaction} from './faction-display-v1113.mjs';
import {fadeUpdate,fadeIn} from './suits-motion-v110-08.mjs';
import {selectionHaptic} from './selection-haptic-v110-09.mjs';
import {disclosureMarkup,setDisclosure} from './suits-drawer-v110-10.mjs';
import {tacticalAdvice} from './stratos-advisor-v1159.mjs?v=1188';
import {resolveCardSelection,collectibleIdentity} from './diamonds-collector-v1165.mjs?v=1201';
const icons={table:'<rect x="7" y="7" width="10" height="10" rx="2"/><path d="M10 2h4v3h-4zM10 19h4v3h-4zM2 10h3v4H2zM19 10h3v4h-3z"/>',trade:'<path d="M3 7h18m-4-4 4 4-4 4M21 17H3m4-4-4 4 4 4"/>',swords:'<path d="m14.5 17.5 3 3 3-3-3-3M3 3l6 2 8 8-4 4-8-8-2-6ZM14 9l5-5 2-1-1 3-5 5M9 14l-5 5-1 2 3-1 5-5"/>',users:'<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2m20 0v-2a4 4 0 0 0-3-3.9"/><circle cx="9" cy="7" r="4"/><path d="M17 3.2a4 4 0 0 1 0 7.6"/>',target:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',training:'<path d="m2 9 10-5 10 5-10 5-10-5Zm4 2v6c4 3 8 3 12 0v-6m4-2v7"/>',shield:'<path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z"/><path d="m9 12 2 2 4-5"/>',settings:'<circle cx="12" cy="12" r="3"/><path d="m9 3-1 3-3 1-2 4 2 2v4l4 3 3-1 3 1 4-3v-4l2-2-2-4-3-1-1-3H9Z"/>',layers:'<path d="m12 2 10 5-10 5L2 7l10-5Zm-10 10 10 5 10-5M2 17l10 5 10-5"/>',medal:'<circle cx="12" cy="15" r="6"/><path d="m7 10-4-7h6l3 6 3-6h6l-4 7m-7 5 2 2 2-2"/>',user:'<circle cx="12" cy="8" r="4"/><path d="M4 22v-2a8 8 0 0 1 16 0v2"/>',arrow:'<path d="M4 12h15m-6-6 6 6-6 6"/>',chev:'<path d="m9 6 6 6-6 6"/>',back:'<path d="m15 6-6 6 6 6"/>'};
const icon=(n,cl='')=>'<svg class="'+cl+'" viewBox="0 0 24 24" aria-hidden="true">'+icons[n]+'</svg>';

const $=id=>document.getElementById(id);
const safe=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const roles={'Diamonds':'Tactical initiative','Verd':'Ascending assault','Afton Down':'Straights & disruption','Boffin':'Calculated descent','Alien Collective':'Hive tactics','Predator':'Relentless counterattack','Mimics':'Adaptation & deception','Crystalline':'Growth & evolution'};
const brief={'Diamonds':'Open below the opponent’s first rank for +3 score.','Verd':'Gain +1 for each ascending adjacent pair, up to +2.','Afton Down':'Deploy three consecutive ranks in any order for +7 score.','Boffin':'Gain +1 for each descending adjacent pair, up to +2.','Alien Collective':'Three Drones grant an extra play; the Queen draws a card and grants another play.','Predator':'Deploy two powerful cards; each gains +1 per consecutive lost engagement.','Mimics':'Copy the enemy’s second value with a 4; exchange their latest value with an 8. Play 11 first if held.','Crystalline':'Retained cards gain +2 each new round, up to +6. Discarded cards reset.'};
function pref(key){try{return localStorage.getItem('suits.ui.'+key)!=='off'}catch{return true}}
export const motionAllowed=()=>pref('motion')&&!matchMedia('(prefers-reduced-motion: reduce)').matches;
function haptic(){selectionHaptic(pref('haptics'))}
export function optionTiles(select,{kind='faction',onChange=()=>{}}={}){
 if(!select)return ()=>{};
 const field=select.closest('.setup-field')||select.parentElement,grid=document.createElement('div');grid.className=kind==='faction'?'v11-armies':'v11-options';grid.setAttribute('role','group');grid.setAttribute('aria-label',select.getAttribute('aria-label')||kind);
 select.classList.add('v11-native-select');select.setAttribute('aria-hidden','true');select.tabIndex=-1;field.append(grid);
 const buttons=new Map();
 function sync(){const opts=Array.from(select.options),valid=new Set(opts.map(o=>o.value));for(const [v,b] of buttons)if(!valid.has(v)){b.remove();buttons.delete(v)}
 for(const [i,o] of opts.entries()){let b=buttons.get(o.value);if(!b){b=document.createElement('button');b.type='button';b.className='v11-choice '+(kind==='faction'?'v11-army':'');b.dataset.option=o.value;
 if(kind==='faction'){b.style.setProperty('--choice-color',factionColor(o.value));b.innerHTML='<span class="v11-symbol">'+factionEmblem(o.value)+'</span><span><b>'+safe(displayFaction(o.value))+'</b><small>'+safe(roles[o.value]||'')+'</small></span><span class="v11-check" aria-hidden="true">✓</span>'}
 else b.innerHTML=(kind==='difficulty'?'<span class="v11-bars" aria-hidden="true">'+[0,1,2].map(n=>'<i class="'+(n<=i?'lit':'')+'"></i>').join('')+'</span>':'')+'<b>'+(o.value==='overpowered'?aiMark:safe(o.textContent))+'</b>'+(kind==='difficulty'?'<small class="v114-xp-rate">'+difficultyMultiplier(o.value)+'× XP</small>':'');
 b.addEventListener('click',()=>{if(select.value===o.value)return;haptic();select.value=o.value;select.dispatchEvent(new Event('change',{bubbles:true}));sync()});buttons.set(o.value,b)}
 if(grid.children[i]!==b)grid.insertBefore(b,grid.children[i]||null);b.disabled=o.disabled;b.setAttribute('aria-pressed',String(o.value===select.value))}onChange(select.value)}
 select.addEventListener('change',sync);sync();return sync;
}
// Standard Verd artwork is public; the Joshua variant is sourced only from
// the current account's entitled, equipped collectible cards.
export function careerHeroArt(deck,ownedCards=[],ownerId=null){
 const faction=deck?.faction;
 if(faction==='Diamonds')return ['./assets/diamonds-collector-v1165/13.webp','./assets/diamonds-collector-v1165/12.webp'];
 if(faction==='Boffin')return ['./assets/boffin-collector-v1190/13.webp','./assets/boffin-collector-v1190/12.webp'];
 if(faction==='Afton Down')return ['./assets/afton-collector-v1173/13.webp','./assets/afton-collector-v1173/12.webp'];
 if(faction!=='Verd')return [null,null];
 const cards=ownerId?ownedCards.filter(c=>c.owner_user_id===ownerId):[];
 return [13,12].map(rank=>{
  const c=resolveCardSelection(cards,'Verd',rank,deck);
  if(!collectibleIdentity(rank,c)||c.serial!==1||c.art_variant!=='joshua-relic')return './assets/verd-collector-v1191/'+rank+'.webp';
  return './assets/verd-collector-v1170/'+(rank===13?'13-relic':rank)+'.webp';
 });
}
export function mountLiveMenu({open,close,canEnter,getProfile,getActiveDeck=()=>null,getOwnedCards=()=>[],onCommand}){
 const root=$('home');if(!root||root.dataset.v11)return null;
 const groups={play:['career','multiplayer-nav','competitive','rules-nav'],collection:['home-profile','trading-nav'],arsenal:['arsenal'],profile:['profile-nav','settings-nav','dev-room-nav','sign-out']};
 const menus=Object.fromEntries(Object.values(groups).flat().map(id=>[id,$(id)?.closest('.match-menu')]));if(Object.values(menus).some(x=>!x))return null;
 const panels={};root.dataset.v11='true';root.dataset.v1180='true';document.body.classList.add('suits-v11');document.body.classList.toggle('no-ui-motion',!pref('motion'));root.querySelector('.home-hero').hidden=true;
 for(const [key,ids] of Object.entries(groups)){
  const panel=document.createElement('section');panel.className='v11-page';panel.dataset.page=key;root.append(panel);panels[key]=panel;
  const heading=document.createElement('div');heading.className='v11-section-head';
  heading.innerHTML='<h2>'+({play:'Play',collection:'Collection',arsenal:'Arsenal',profile:'Profile'}[key])+'</h2>';
  panel.append(heading);for(const id of ids)panel.append(menus[id]);
 }
 const tiles=document.createElement('div');tiles.className='v11-play-tiles';panels.play.insertBefore(tiles,menus['multiplayer-nav']);tiles.append(menus['multiplayer-nav'],menus.competitive);
 // Keep the original links and handlers. Tables now has its own one-tap entry.
 const tables=$('multiplayer-nav-drawer').querySelector('a[href*="tables-lab.html"]');
 const tablesRow=document.createElement('div');tablesRow.className='match-menu v1180-tables';
 tables.className='home-nav';tables.innerHTML=icon('table')+'<span class="v11-menu-copy"><b>Tables</b><small>2–5 player warfare</small></span>'+icon('chev','v1180-chevron');
 tablesRow.append(tables);panels.play.insertBefore(tablesRow,menus['rules-nav']);
 const daily=document.createElement('button');daily.type='button';daily.className='v1180-daily';daily.innerHTML=icon('medal')+'<span class="v1180-daily-copy"><b>Daily challenge</b><small></small></span><span class="v1180-daily-progress"><span class="v1180-progress-track" aria-hidden="true"><i></i></span><small></small></span>'+icon('chev','v1180-chevron');
 panels.play.insertBefore(daily,menus['rules-nav']);
 const dailyItem=()=>commandItems(getProfile()).find(x=>x.id==='daily');
 function refreshDaily(){const item=dailyItem();if(!item)return;const d=item.d;
  daily.querySelector('.v1180-daily-copy small').textContent=d.title+(d.faction?' · '+displayFaction(d.faction):'');
  daily.querySelector('.v1180-daily-progress small').textContent=d.earned?'Done':d.progress+'/'+d.goal;
  daily.querySelector('.v1180-progress-track i').style.width=(d.goal?Math.min(100,100*d.progress/d.goal):0)+'%';
  daily.setAttribute('aria-label','Daily challenge: '+d.title+' · '+item.foot);
 }
 daily.onclick=()=>{if(canEnter()){haptic();onCommand(dailyItem())}};
 let dailyDay='';setInterval(()=>{const day=dailyItem()?.d.day;if(day!==dailyDay){dailyDay=day;refreshDaily()}},60000);
 const briefings=document.createElement('details');briefings.className='v1180-briefings';
 briefings.innerHTML='<summary>'+icon('layers')+'<span>Command Center</span>'+icon('chev','v1180-chevron')+'</summary>';
 const commandHost=document.createElement('div');briefings.append(commandHost);panels.profile.insertBefore(briefings,menus['sign-out']);
 const command=mountCommandCenter(commandHost,{getProfile,onAction:onCommand,motion:motionAllowed});
 briefings.addEventListener('toggle',()=>command.show());
 const patchButton=document.createElement('button');patchButton.type='button';patchButton.className='v11-row-link patch-notes-link';patchButton.innerHTML=icon('layers')+'<span><b>Patch Notes</b><small>Version history and latest updates</small></span>'+icon('chev');patchButton.onclick=()=>command.openPatchNotes();panels.profile.insertBefore(patchButton,menus['sign-out']);
 // Consolidate the original progression controls into the one live Player Profile.
 // Preserve the actual nodes (including cloud sync, backup and medal IDs).
 const profilePanel=$('profile-menu').querySelector(':scope > .panel');
 const profileLabel=$('profile-label'),identity=document.createElement('section');
 identity.id=profileLabel.id;identity.className='v1225-profile-identity';identity.innerHTML='<div class="profile-hero-person"><span class="v11-emblem">'+icon('user')+'</span><div><div id="profile-hero-name"></div><div id="profile-hero-rank"></div></div></div><div class="profile-hero-progress"><div class="row"><b id="profile-hero-level"></b><small id="profile-hero-total"></small></div><div class="xp-track" role="progressbar" aria-label="XP toward next level" aria-valuemin="0" aria-valuemax="100"><i></i></div><small id="profile-hero-next"></small></div>';profileLabel.removeAttribute('id');profileLabel.textContent='Player Profile';profilePanel.prepend(identity);
 const history=document.createElement('a');history.className='v11-row-link v1225-history';history.href='./multiplayer-v100.html?v=1232#history';history.innerHTML=icon('users')+'<span><b>Multiplayer match history</b><small>Ranked skill and recent online matches</small></span>'+icon('chev');
 const medalGallery=$('medal-gallery'),medalDetails=document.createElement('details');
 medalDetails.className='v1225-medal-details';medalDetails.innerHTML='<summary>Combat medals</summary>';medalGallery.querySelector(':scope > .row').remove();medalGallery.classList.remove('menu-content');medalDetails.append(medalGallery);
 const cloud=$('cloud-dialog');cloud.classList.remove('menu-content');
 // Reuse the actual export button beside Sync now, not a second backup or sync handler.
 const exportButton=$('export-profile'),arsenalButton=$('open-store'),oldActions=exportButton.parentElement;
 const cloudActions=document.createElement('div');cloudActions.className='v1225-cloud-actions';cloudActions.append($('cloud-retry'),exportButton);cloud.append(cloudActions);oldActions.before(arsenalButton);oldActions.remove();
 const practiceNote=profilePanel.querySelector(':scope > p.muted');practiceNote.textContent='Standard 15 HP matches earn XP; custom HP is practice.';
 const accountDetails=document.createElement('details');accountDetails.className='profile-account-details';accountDetails.innerHTML='<summary>Account details</summary>';
 accountDetails.append(profilePanel.querySelector('label[for=nickname]'),$('nickname').parentElement);
 const cloudInfo=document.createElement('details');cloudInfo.className='profile-cloud-info';cloudInfo.innerHTML='<summary>About cloud saves</summary>';cloudInfo.append(cloud.querySelector('p:not([id])'));cloud.append(cloudInfo);
 const secondary=document.createElement('div');secondary.className='profile-secondary';secondary.append(history,cloud,$('profile-passives'),arsenalButton,practiceNote);
 profilePanel.append($('profile-stats'),secondary,medalDetails,accountDetails);
 // Retired rows do not participate in routing, focus or the accessibility tree.
 for(const id of ['medal-nav','cloud-nav','customization-nav'])$(id).closest('.match-menu').remove();
 const prefs=document.createElement('div');for(const [key,label] of [['motion','Menu animations'],['haptics','Haptic feedback']]){const row=document.createElement('div');row.className='row v11-pref-row';const text=document.createElement('span');text.textContent=label;const b=document.createElement('button');b.type='button';const update=()=>{b.setAttribute('aria-pressed',String(pref(key)));b.textContent=pref(key)?'On':'Off'};update();b.onclick=()=>{try{localStorage.setItem('suits.ui.'+key,pref(key)?'off':'on')}catch{}document.body.classList.toggle('no-ui-motion',!pref('motion'));update()};row.append(text,b);prefs.append(row)}$('gameplay-settings').insertBefore(prefs,$('test-sound-effects'));
 function decorate(id,ico,title,sub=''){const b=$(id);b.innerHTML=icon(ico)+'<span class="v11-menu-copy"><b>'+title+'</b>'+(sub?'<small>'+sub+'</small>':'')+'</span><span class="match-chevron" aria-hidden="true">›</span>'}
 // Move the live profile copy (one unique ID) onto the compact Play header.
 const profileQuick=document.createElement('button');profileQuick.type='button';profileQuick.className='v1180-profile-quick';profileQuick.setAttribute('aria-label','Open commander profile');
 profileQuick.innerHTML='<span class="v11-emblem">'+icon('shield')+'</span>';
 profileQuick.append($('home-profile-copy'));profileQuick.insertAdjacentHTML('beforeend',icon('chev','v1180-chevron'));
 panels.play.prepend(profileQuick);
 decorate('home-profile','layers','My Decks','Manage saved loadouts');$('home-profile').querySelector('small').id='active-deck-summary';
 // Preserve the actual collection anchor and its live ownership count.
 const ownedCards=$('collection-link'),collectionSummary=$('collection-summary'),collectionRow=document.createElement('div');
 collectionRow.className='match-menu v1180-collection-cards';ownedCards.className='home-nav';decorate('collection-link','layers','Your Cards');
 ownedCards.querySelector('.v11-menu-copy').append(collectionSummary);collectionRow.append(ownedCards);panels.collection.insertBefore(collectionRow,menus['trading-nav']);
 const tradingSummary=$('trading-summary');decorate('trading-nav','trade','Trading Table');$('trading-nav').querySelector('.v11-menu-copy').append(tradingSummary);
 $('career').innerHTML='<span class="v1180-hero-art" aria-hidden="true"><span class="v1180-hero-emblem"></span><img class="v1180-art-back" alt="" hidden><img class="v1180-art-front" alt="" hidden></span><span class="v1180-hero-copy"><span class="v1180-hero-loadout"></span><b class="v1180-hero-title">CAREER</b><small>Veteran · Solo gameplay</small><span class="v1180-deploy">Deploy '+icon('arrow')+'</span></span>';
 let lastArtKey=null;
 function refreshDeck(){
  const deck=getActiveDeck(),f=deck?.faction||'',career=$('career'),loadout=career.querySelector('.v1180-hero-loadout');
  loadout.textContent=deck?.name?deck.name: f?displayFaction(f)+' loadout':'Loadout unavailable';
  const summary=$('active-deck-summary');if(summary)summary.textContent=deck?.name?'Active deck · '+deck.name:'Manage saved loadouts';
  const art=careerHeroArt(deck,getOwnedCards(),getProfile()?.accountUid),artKey=JSON.stringify([f,...art]);
  if(lastArtKey===artKey)return;lastArtKey=artKey;
  career.style.setProperty('--v1180-faction',f?factionColor(f):'#a3a6ad');
  career.querySelector('.v1180-hero-emblem').innerHTML=f?factionEmblem(f):icon('swords');
  for(const [i,selector] of ['.v1180-art-front','.v1180-art-back'].entries()){
   const img=career.querySelector(selector);img.hidden=true;img.onload=null;img.onerror=null;if(art[i]){const src=art[i];img.onload=()=>{if(lastArtKey===artKey&&img.getAttribute('src')===src)img.hidden=false};img.onerror=()=>{img.hidden=true};img.src=src;if(img.complete&&img.naturalWidth>0)img.hidden=false}else img.removeAttribute('src');
  }
 }
 decorate('multiplayer-nav','users','Multiplayer','');const presence=$('active-players');presence.classList.add('v1182-presence');$('multiplayer-nav').querySelector('.v11-menu-copy').append(presence);decorate('competitive','target','Competitive','Test your strategy');decorate('rules-nav','training','Training Academy');decorate('profile-nav','user','Player Profile','Rank, stats, medals and cloud saves');
 const settingsLabel=$('debrief-setting-label');decorate('settings-nav','settings','Gameplay settings','Audio and display preferences');settingsLabel.hidden=true;$('settings-nav').append(settingsLabel);
 const header=$('pull-surface').firstElementChild;header.classList.add('v11-header','v1180-header');const brand=document.createElement('div');brand.className='v11-brand';brand.append(header.querySelector('h1'),$('game-version'));header.prepend(brand);
 const marks=document.createElement('span');marks.className='v1180-marks';marks.setAttribute('aria-hidden','true');marks.innerHTML='<i>♦</i><i>♣</i><i>♥</i><i>♠</i>';header.append(marks);
 const gear=document.createElement('button');gear.type='button';gear.id='v11-gear';gear.setAttribute('aria-label','Gameplay settings');gear.innerHTML=icon('settings');header.append(gear);$('refresh-game').insertAdjacentHTML('beforeend','<span>Update</span>');
 const nav=document.createElement('nav');nav.className='v11-nav';nav.setAttribute('aria-label','Main navigation');nav.innerHTML=[['play','Play','swords'],['collection','Collection','layers'],['arsenal','Arsenal','shield'],['profile','Profile','user']].map(([key,label,ico])=>'<button type="button" data-page="'+key+'">'+icon(ico)+'<span>'+label+'</span></button>').join('');root.append(nav);
 const back=document.createElement('button');back.type='button';back.className='v11-setup-back';back.innerHTML=icon('back')+' Back';panels.play.prepend(back);
 let route='play';
 function show(page,setup=''){const old=route;route=page;root.dataset.page=page;root.dataset.setup=setup;for(const [k,p] of Object.entries(panels))p.hidden=k!==page;for(const b of nav.children){if(b.dataset.page===page)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current')}if(old!==page)fadeIn(panels[page],motionAllowed);refreshDeck();refreshDaily();command.show()}
 function navigate(page){if(!canEnter())return;haptic();close();show(page);if(page==='arsenal')open('arsenal');window.scrollTo(0,0)}
 profileQuick.onclick=()=>{if(!canEnter())return;haptic();close();show('profile');open('profile-nav');window.scrollTo(0,0)};
 nav.addEventListener('click',e=>{const b=e.target.closest('button[data-page]');if(b)navigate(b.dataset.page)});gear.onclick=()=>{if(!canEnter())return;close();show('profile');open('settings-nav')};back.onclick=()=>{close();show('play');window.scrollTo(0,0)};
 const factionField=$('f').closest('.setup-field');const frame=document.createElement('div');frame.className='v11-brief-frame';frame.innerHTML='<div class="v11-brief"></div>'+Object.values(brief).map(t=>'<div class="v11-brief v11-brief-size" inert aria-hidden="true">'+safe(t)+'</div>').join('');factionField.after(frame);const details=frame.firstElementChild;
 const briefing=document.createElement('details');briefing.className='v1182-faction-brief';briefing.innerHTML='<summary><span>Faction briefing</span><small></small><span aria-hidden="true">›</span></summary>';frame.before(briefing);briefing.append(frame,...['player-alien-brief','all-in-brief','signature-brief','infiltration-brief'].map($));const syncFaction=()=>{const f=$('f').value;details.style.setProperty('--choice-color',factionColor(f));briefing.querySelector('summary small').textContent=roles[f]||'';fadeUpdate(details,brief[f]||'',(el,v)=>el.textContent=v,motionAllowed)};$('f').addEventListener('change',syncFaction);syncFaction();
 const syncDifficulty=optionTiles($('style'),{kind:'difficulty'});
 const hpField=$('hp').closest('.setup-field');const settings=document.createElement('div');settings.innerHTML=disclosureMarkup({kind:'v11-match-settings',id:'v11-match-settings-panel',title:'Match settings',meta:$('hp').value+' HP',body:''});const opts=settings.firstElementChild;hpField.before(opts);opts.querySelector('.release-content').append(hpField);opts.querySelector('.release-toggle').onclick=()=>setDisclosure(opts,!opts.classList.contains('expanded'));$('hp').addEventListener('change',()=>opts.querySelector('.release-meta').textContent=$('hp').value+' HP');
 show('play');
 return {refreshDeck,refreshCommand(){refreshDeck();refreshDaily();command.refresh()},showFor(id){if(id==='career'||id==='competitive'){show('play',id);syncFaction();syncDifficulty();opts.querySelector('.release-meta').textContent=$('hp').value+' HP';window.scrollTo(0,0)}else if(id==='arsenal')show('arsenal');else if(groups.profile.includes(id))show('profile');else if(groups.collection.includes(id))show('collection');else show('play')},reset(){show('play')},closed(id){if(id==='career'||id==='competitive')show('play')}};
}
export function paintLiveRecord(profile,skill){const w=Number(profile.wins)||0,l=Number(profile.losses)||0,d=Number(profile.draws)||0,n=w+l+d,f=profile.preferredFaction;const metric=(v,t)=>'<div><b>'+safe(v)+'</b><small>'+t+'</small></div>';const html='<div class="v11-record-head"><small>Career record</small><b>'+safe(f?displayFaction(f):'Not selected')+' · preferred faction</b></div><div class="v11-record-grid">'+metric(w+'–'+l,'Wins / losses')+metric(n?Math.round(w/n*100)+'%':'—','Win rate')+metric(l?(w/l).toFixed(2):w?'∞':'—','W/L ratio')+'</div><div class="v11-ranked"><small>RANKED WARFARE</small>'+(skill?'<b>'+safe(skill.rating)+' rating</b><p>Peak '+safe(skill.peak)+' · '+safe(skill.wins)+' W / '+safe(skill.losses)+' L</p>':'<p>Ranked record unavailable until synchronized.</p>')+'</div>';for(const id of ['v11-live-record','v11-profile-record','v11-dossier-record']){const el=$(id);if(el&&el.dataset.markup!==html){el.innerHTML=html;el.dataset.markup=html}}}
export function liveAdvice({own,enemy,turn,round,rounds,smallStraightBonus=0,ranked=false,cfg={},infiltration=null,verdOptions=[]}){const known=intelAdvice(own,ranked);if(ranked)return known||(turn===0?'Choose your deployment carefully.':'Watch the opponent’s deployment.');try{return tacticalAdvice({own,enemy,turn,round,rounds,cfg:{...cfg,smallStraightBonus},infiltration,verdOptions})}catch{return known||'Review the visible cards before deploying.'}}
export function hudHead({side,faction,factionKey=faction,name,base,adviceId,ai=false}){return '<div class="v11-hud-head"><div class="v11-hud-name"><small class="v11-side">'+safe(side)+'</small><b>'+factionEmblem(factionKey)+' '+safe(faction)+'</b><small>'+(ai?aiMark+(name?' · '+safe(name):''):safe(name))+'</small></div>'+(adviceId?'<details class="v11-advice"><summary>✦ Advice</summary><div class="v11-advice-panel"><small>✦ '+aiMark+' SUGGESTS</small><p id="'+adviceId+'" role="status"></p></div></details>':'')+'<div class="v11-deployed"><small>DEPLOYED</small><b>'+base+'</b></div></div>'}
export function paintBattle(root,markup,{adviceId,tip,phaseChanged=false}={}){const statusOpen=!!root.querySelector('.cp-status-disclosure[open]'),adviceOpen=!!root.querySelector('.v11-advice[open]');const oldArena=root.querySelector('.arena.v11-zoned'),oldRail=root.querySelector('.cp-status-rail'),arenaScroll=oldArena?.scrollTop??0,railScroll=oldRail?.scrollLeft??0;const template=document.createElement('template');template.innerHTML=markup;const old=adviceId&&root.querySelector('#'+adviceId),fresh=adviceId&&template.content.querySelector('#'+adviceId);if(old&&fresh)fresh.replaceWith(old);retainIntelToast(root,template);root.replaceChildren(template.content);layoutBattle(root);if(!phaseChanged){const disclosure=root.querySelector(".cp-status-disclosure"),advice=root.querySelector(".v11-advice");if(disclosure)disclosure.open=statusOpen;if(advice)advice.open=adviceOpen;const arena=root.querySelector('.arena.v11-zoned'),rail=root.querySelector('.cp-status-rail');if(arena)arena.scrollTop=arenaScroll;if(rail)rail.scrollLeft=railScroll}if(adviceId&&tip!=null){const el=root.querySelector('#'+adviceId);if(el)fadeUpdate(el,tip,(e,v)=>e.textContent=v,motionAllowed)}if(phaseChanged)fadeIn(root,motionAllowed)}

export function layoutBattle(root){
 const layout=root.querySelector(':scope > .table-layout');
 const hand=layout?.querySelector(':scope > .hand');
 root.classList.toggle('v1172-active-hand',!!hand);
 // Keep the existing STRATOS toggle and phase timer on one row during combat.
 // The original nodes, event delegation and clock update IDs stay intact.
 if(hand){
  const control=Array.from(root.children).find(e=>e.querySelector(':scope > [data-advisor-toggle]'));
  const clock=root.querySelector(':scope > :is(.shared-phase-clock,.pvp-clock)');
  if(control&&clock&&control!==clock){clock.classList.add('v1185-clock-controls');control.classList.add('v1185-advisor-control');clock.insertBefore(control,clock.querySelector(':scope > strong'));}
 }

 if(hand){
  // Long Round 5 ability alerts remain readable; the hand remains in a bottom dock.
  const notices=Array.from(root.children).filter(e=>e.matches('.combat-ability-alert'));
  if(notices.length){const stack=document.createElement('div');stack.className='v1172-alert-stack';notices[0].before(stack);stack.append(...notices);}
 }

 for(const stat of root.querySelectorAll('.table-layout .stat,.stats .stat')){
  const head=stat.querySelector(':scope > .v11-hud-head'),row=stat.querySelector(':scope > .row'),bar=stat.querySelector(':scope > .bar');
  if(!head||!row||!bar)continue;
  stat.classList.add('v11-stat');row.classList.add('v11-vitals');const cp=row.querySelector('.cp-value');if(cp)row.insertBefore(bar,cp);
 }
 for(const arena of root.querySelectorAll('.table-layout .arena')){
  const separator=arena.querySelector(':scope > .arena-divider,:scope > .fx-score');
  if(!separator)continue;
  if(!arena.querySelector(':scope > .arena-side')){
   const before=document.createElement('section'),after=document.createElement('section');before.className='arena-side';after.className='arena-side';
   for(const child of Array.from(arena.children).slice(0,Array.from(arena.children).indexOf(separator)))before.append(child);
   for(const child of Array.from(arena.children).slice(Array.from(arena.children).indexOf(separator)+1))after.append(child);
   arena.prepend(before);arena.append(after);
  }
  arena.classList.add('v11-zoned');
 }
 for(const row of root.querySelectorAll('.table-layout .cards,.prepare .cards')){
  const count=Array.from(row.children).filter(x=>x.matches('.card,.draw-card-wrap')).length;
  row.style.setProperty('--v11-count',Math.max(1,count));if(row.closest('.prepare'))row.classList.add('v11-prepare-cards');
 }
 // Preserve full score review and all actions. No changes to scoring or server state.
}

