// Public, presentation-only faction previews. No account, inventory or match reads.
import {alienCard} from './battle-cards-v1150.mjs?v=1201';
import {raceCard} from './crystalline-cards-v1191.mjs?v=1201';
import {crystal,M10,M12} from './new-races-v1109.mjs';
import {factionEmblem} from './faction-emblems-v1113.mjs';
import {displayFaction} from './faction-display-v1113.mjs';

export const WELCOME_ROTATION_MS=8000;
export const WELCOME_FACTIONS=Object.freeze([
 {faction:'Boffin',color:'#6e9ec8',folder:'boffin-collector-v1190'},
 {faction:'Diamonds',color:'#bb6374',folder:'diamonds-collector-v1165'},
 {faction:'Verd',color:'#75a981',folder:'verd-collector-v1191'},
 {faction:'Afton Down',color:'#d0ab75',folder:'afton-collector-v1173'},
 {faction:'Alien Collective',color:'#b18bed',ranks:[103,108]},
 {faction:'Crystalline',color:'#88c9d1',ranks:[crystal(12),crystal(10)]},
 {faction:'Predator',color:'#d09574',ranks:[216,215],preview:true},
 {faction:'Mimics',color:'#b3a4d6',ranks:[M12,M10],preview:true}
].map(Object.freeze));
export function nextWelcomeIndex(index){return (index+1)%WELCOME_FACTIONS.length}
const inertCard=markup=>markup.replace(/^<button /,'<div ').replace(/<\/button>$/,'</div>').replace(/\sdisabled(?=\s|>)/,'').replace(/\saria-label="[^"]*"/,' aria-hidden="true"');
function vanguardCard(rank){const v=rank-200;return '<div class="card predator-card" aria-hidden="true"><span class="corner">'+v+'</span><span class="pip"><strong>'+v+'</strong><i>'+factionEmblem('Predator')+'</i></span><span class="corner bottom">'+v+'</span></div>'}
export function welcomePair(item){
 if(item.folder)return [13,12].map(rank=>'<img class="welcome-public-card" src="./assets/'+item.folder+'/'+rank+'.webp" alt="" draggable="false">');
 return item.ranks.map(rank=>item.faction==='Alien Collective'?inertCard(alienCard(rank)):
 item.faction==='Predator'?vanguardCard(rank):inertCard(raceCard(rank)));
}
export function mountWelcomeShowcase({root,onSelect=()=>{},intervalMs=WELCOME_ROTATION_MS}={}){
 if(!root)return null;
 // Keep the fixed welcome outside the game's transformed pull-to-refresh surface.
 if(root.parentElement!==document.body)document.body.append(root);
 const stage=root.querySelector('.welcome-stage'),front=root.querySelector('.welcome-front'),back=root.querySelector('.welcome-back'),label=root.querySelector('.welcome-faction'),pause=root.querySelector('#welcome-pause'),next=root.querySelector('#welcome-next'),title=root.querySelector('#welcome-title');
 const motion=matchMedia('(prefers-reduced-motion: reduce)');
 const preloaded=new Map();
 let index=0,visible=false,paused=motion.matches||document.body.classList.contains('no-ui-motion'),timer=null;
 function clear(){clearTimeout(timer);timer=null}
 function schedule(){clear();if(visible&&!paused&&!document.hidden)timer=setTimeout(advance,intervalMs)}
 function render(){
  const item=WELCOME_FACTIONS[index],name=displayFaction(item.faction),[a,b]=welcomePair(item);
  stage.dataset.faction=item.faction;stage.style.setProperty('--welcome-faction-color',item.color);
  stage.setAttribute('aria-label',name+' card showcase'+(item.preview?' — development preview':''));
  front.innerHTML=a;back.innerHTML=b;label.textContent=name+(item.preview?' · Development preview':'');
  // Decorative cards are never banked, equipped, inspected, or assigned physical IDs.
  root.dataset.rotationPaused=String(paused);pause.textContent=paused?'▶':'Ⅱ';pause.setAttribute('aria-label',paused?'Resume card rotation':'Pause card rotation');
  // Repaint the two public faces as a single pair; the CSS only animates their opacity/tilt.
  stage.classList.remove('welcome-enter');void stage.offsetWidth;stage.classList.add('welcome-enter');
  // Load only the next pair in advance, never delay the sign-in actions.
  if(!paused)for(const html of welcomePair(WELCOME_FACTIONS[nextWelcomeIndex(index)])){
   for(const [,src] of html.matchAll(/\bsrc="([^"]+)"/g))if(!preloaded.has(src)){
    const img=new Image();img.decoding='async';img.fetchPriority='low';img.src=src;preloaded.set(src,img);
   }
  }
 }
 function advance(){index=nextWelcomeIndex(index);render();schedule()}
 function setPaused(value){paused=value;root.dataset.rotationPaused=String(paused);pause.textContent=paused?'▶':'Ⅱ';pause.setAttribute('aria-label',paused?'Resume card rotation':'Pause card rotation');schedule()}
 pause.addEventListener('click',()=>setPaused(!paused));next.addEventListener('click',advance);
 document.addEventListener('visibilitychange',schedule);
 motion.addEventListener?.('change',e=>setPaused(e.matches||document.body.classList.contains('no-ui-motion')));
 root.querySelectorAll('[data-welcome-mode]').forEach(button=>button.addEventListener('click',()=>{
  if(!visible)return;
  hide();onSelect(button.dataset.welcomeMode);
 }));
 function show(){if(visible)return true;visible=true;root.hidden=false;root.scrollTop=0;render();schedule();title.focus({preventScroll:true});return true}
 function hide(){visible=false;clear();root.hidden=true;front.replaceChildren();back.replaceChildren();preloaded.clear()}
 return {show,hide,get visible(){return visible}};
}
