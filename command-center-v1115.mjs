import {latestPatch,createPatchDialog} from './patch-notes-v1115.mjs?v=1226';
import {displayFaction} from './faction-display-v1113.mjs';
import {brandText} from './stratos-brand-v1107.mjs';
import {dailyChallenge,dailyProgress,awardDaily,awardOnlineDaily} from './daily-challenges-v1158.mjs?v=1206';
export {dailyChallenge,dailyProgress,awardDaily,awardOnlineDaily};
export const dailyReward=250;
const factions=['Diamonds','Verd','Afton Down','Boffin'];
const tips=[
 {faction:'Diamonds',title:'Take the initiative',desc:'Open below your opponent’s first rank for a +3 faction bonus.'},
 {faction:'Verd',title:'Build momentum',desc:'Deploy in ascending order for up to +2 faction score.'},
 {faction:'Afton Down',title:'Find common ground',desc:'Matching enemy ranks earns your faction bonus.'},
 {faction:'Boffin',title:'Every card has a purpose',desc:'Save a 2 for Systems Sabotage.'}
];
export function commandItems(profile,now=new Date()){
 const d=dailyProgress(profile,now),last=[...(profile?.history||[])].reverse().find(m=>m.mode==='career'||m.mode==='competitive'),tip=tips[Math.floor(Date.parse(d.day+'T00:00:00Z')/86400000)%tips.length];
 return [{id:'daily',tag:'DAILY CHALLENGE',title:d.faction?'Operation: '+displayFaction(d.faction):'Daily operation',desc:d.title+(d.faction?' as '+displayFaction(d.faction):'')+'. Standard matches only.',foot:d.earned?'Completed · +'+d.reward+' XP earned':d.progress>=d.goal?'Complete · syncing '+d.reward+' XP':d.progress+'/'+d.goal+' complete · +'+d.reward+' XP',d},
 {id:'news',tag:"WHAT’S NEW",title:latestPatch.title,desc:latestPatch.changes[0],foot:'Explore v'+latestPatch.version},
 {id:'quick',tag:'QUICK DEPLOY',title:last?'Play '+(last.mode==='competitive'?'Competitive':'Career')+' again':'Start your Career',desc:last?displayFaction(last.faction)+' · '+({overpowered:'STRATOS',veteran:'Veteran',recruit:'Recruit',alien:'Alien'}[last.difficulty]||'Veteran'):'Choose your faction and difficulty.',foot:'Prepare for battle',last},
 {id:'tip',tag:"STRATOS’S TACTICAL BRIEF",title:tip.title,desc:tip.desc,foot:tip.faction+' faction spotlight',tip},
 {id:'share',tag:'REFERRAL REWARD',title:'SHARE THE WEALTH',desc:'Invite a friend through your personal link. Earn an exclusive CP ability when they join and verify.',foot:'Get your referral link'}];
}
export function mountCommandCenter(parent,{getProfile=()=>({}),onAction=()=>{},motion=()=>true}={}){
 const section=document.createElement('section');section.className='v116-command';section.setAttribute('aria-label','Command Center');
 section.innerHTML='<div class="v116-command-head"><small>✦ COMMAND CENTER</small><button type="button" class="v116-pause" aria-label="Pause rotation">Ⅱ</button></div><button type="button" class="v116-banner"><span class="v116-content"></span></button><div class="v116-dots" role="group" aria-label="Choose briefing"></div>';
 parent.append(section);const button=section.querySelector('.v116-banner'),content=section.querySelector('.v116-content'),pause=section.querySelector('.v116-pause'),dots=section.querySelector('.v116-dots');let index=0,manualPause=false,hover=false,touch=null,timer=null,transition=null,ignoreClick=false,items=commandItems(getProfile());
 const patch=createPatchDialog(),dialog=patch.dialog;
 const enabled=()=>!document.hidden&&!section.closest('[hidden]')&&!section.closest('[inert]')&&section.getClientRects().length>0&&!dialog.open;
 function schedule(){clearTimeout(timer);if(!manualPause&&!hover&&!section.contains(document.activeElement)&&motion()&&enabled())timer=setTimeout(()=>go(index+1),4000)}
 function paint(){items=commandItems(getProfile());const item=items[index];button.dataset.slide=item.id;content.replaceChildren();for(const [tag,text,cls] of [['small',item.tag,'v116-tag'],['strong',item.title,'v116-title'],['span',item.desc,'v116-description'],['span',item.foot+'  ›','v116-foot']]){const e=document.createElement(tag);e.className=cls;e.innerHTML=brandText(text);content.append(e)}for(const [i,d] of [...dots.children].entries())d.setAttribute('aria-current',String(i===index));}
 function go(next,animate=true){clearTimeout(transition);index=((next%items.length)+items.length)%items.length;if(animate&&motion()){content.style.opacity='0';transition=setTimeout(()=>{paint();content.style.opacity='1'},150)}else{paint();content.style.opacity='1'}schedule()}
 for(let i=0;i<items.length;i++){const dot=document.createElement('button');dot.type='button';dot.setAttribute('aria-label','Show '+['daily challenge','release notes','quick deploy','tactical brief','Share the Wealth'][i]);dot.onclick=()=>go(i);dots.append(dot)}
 pause.onclick=()=>{manualPause=!manualPause;pause.textContent=manualPause?'▶':'Ⅱ';pause.setAttribute('aria-label',manualPause?'Resume rotation':'Pause rotation');schedule()};
 button.onclick=()=>{if(ignoreClick){ignoreClick=false;return}items=commandItems(getProfile());const item=items[index];if(item.id==='news'){patch.open();schedule()}else onAction(item)};
 section.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse'){hover=true;schedule()}});section.addEventListener('pointerleave',()=>{hover=false;schedule()});
 section.addEventListener('focusin',schedule);section.addEventListener('focusout',()=>setTimeout(schedule,0));
 button.addEventListener('touchstart',e=>{touch=e.changedTouches[0].clientX;clearTimeout(timer)},{passive:true});button.addEventListener('touchend',e=>{if(touch!==null){let delta=e.changedTouches[0].clientX-touch;if(Math.abs(delta)>35){ignoreClick=true;go(index+(delta<0?1:-1));setTimeout(()=>ignoreClick=false,350)}}touch=null;schedule()},{passive:true});button.addEventListener('touchcancel',()=>{touch=null;schedule()});
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)paint();schedule()});dialog.addEventListener('close',schedule);
 const observer=new MutationObserver(schedule);observer.observe(parent.closest('#home'),{attributes:true,attributeFilter:['hidden','inert','data-page','data-setup']});observer.observe(document.body,{attributes:true,attributeFilter:['class','data-screen']});
 let shownDay=dailyChallenge().day;setInterval(()=>{const day=dailyChallenge().day;if(day!==shownDay){shownDay=day;paint();schedule()}},1000);paint();schedule();return {refresh(){paint();schedule()},show(){paint();schedule()},openPatchNotes(){patch.open();schedule()}};
}
