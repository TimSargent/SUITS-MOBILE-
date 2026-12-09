import {displayFaction} from './faction-display-v1113.mjs';
import {brandText} from './stratos-brand-v1107.mjs';
// UTC day boundary is shared by all players. Progress comes from completed, eligible Career results.
const factions=['Diamonds','Verd','Afton Down','Boffin'];
export const dailyReward=250;
export function dailyChallenge(now=new Date()){
 const day=now.toISOString().slice(0,10),n=Math.floor(Date.parse(day+'T00:00:00Z')/86400000);
 return {day,id:'daily-'+day,faction:factions[n%factions.length],goal:3,reward:dailyReward};
}
export function dailyProgress(profile,now=new Date()){
 const task=dailyChallenge(now),history=profile?.history||[],rows=history.filter(m=>m.date?.slice(0,10)===task.day);
 const unique=[...new Map(rows.filter(m=>m.id).map(m=>[m.id,m])).values()];
 const progress=unique.filter(m=>m.mode==='career'&&m.faction===task.faction&&m.endReason!=='inactivity').reduce((sum,m)=>sum+(m.roundLog||[]).filter(r=>r.scores?.[0]>r.scores?.[1]).length,0);
 return {...task,progress:Math.min(task.goal,progress),earned:unique.some(m=>m.dailyChallenge===task.id)||profile?.dailyRewardDay===task.day};
}
// Called only after settlement has appended a new eligible match. Same-profile duplicate calls cannot pay twice.
export function awardDaily(profile,reward,record,now=new Date()){
 if(!reward?.eligible||!record||record!==profile.history.at(-1)||record.mode!=='career'||record.endReason==='inactivity')return false;
 const d=dailyProgress(profile,now);
 if(record.faction!==d.faction||record.date?.slice(0,10)!==d.day||d.earned||d.progress<d.goal)return false;
 record.dailyChallenge=d.id;profile.dailyRewardDay=d.day;
 profile.xp+=d.reward;profile.spendable+=d.reward;profile.factions[record.faction].xp+=d.reward;record.xp+=d.reward;reward.total+=d.reward;reward.after=profile.xp;reward.rows.push({name:'Daily Challenge · '+d.faction,xp:d.reward});return true;
}
const tips=[
 {faction:'Diamonds',title:'Take the initiative',desc:'Open below your opponent’s first rank for a +3 faction bonus.'},
 {faction:'Verd',title:'Build momentum',desc:'Deploy in ascending order for up to +2 faction score.'},
 {faction:'Afton Down',title:'Find common ground',desc:'Matching enemy ranks earns your faction bonus.'},
 {faction:'Boffin',title:'Every card has a purpose',desc:'Save a 2 for Systems Sabotage.'}
];
const releases=[['Full Arsenal','All faction abilities and solo passives are available immediately; no XP locks.'],['New alien races','Mimics and Crystalline enter Career and Competitive playtesting.'],['Introducing STRATOS','Our strategic AI has a new name and our original SUITS lettering.'],['Command Center','Rotating daily missions, release notes, quick deployment and tactical tips.'],['Adaptive Arsenal','Retired: all difficulties now have full arsenal access.'],['Intelligence & XP','Boffin intelligence remains visible; Veteran earns 1.5× and STRATOS 2.5× performance XP.']];
export function commandItems(profile,now=new Date()){
 const d=dailyProgress(profile,now),last=[...(profile?.history||[])].reverse().find(m=>m.mode==='career'||m.mode==='competitive'),tip=tips[Math.floor(Date.parse(d.day+'T00:00:00Z')/86400000)%tips.length];
 return [{id:'daily',tag:'DAILY CHALLENGE',title:'Operation: '+d.faction,desc:'Win 3 engagements as '+d.faction+' in Career.',foot:d.earned?'Completed · +250 XP earned':d.progress+'/3 complete · +250 XP',d},
 {id:'news',tag:"WHAT’S NEW",title:'Command Center',desc:'New daily missions and streamlined home layout.',foot:'Explore v1.1.8'},
 {id:'quick',tag:'QUICK DEPLOY',title:last?'Play '+(last.mode==='competitive'?'Competitive':'Career')+' again':'Start your Career',desc:last?displayFaction(last.faction)+' · '+({overpowered:'STRATOS',veteran:'Veteran',recruit:'Recruit',alien:'Alien'}[last.difficulty]||'Veteran'):'Choose your faction and difficulty.',foot:'Prepare for battle',last},
 {id:'tip',tag:"STRATOS’S TACTICAL BRIEF",title:tip.title,desc:tip.desc,foot:tip.faction+' faction spotlight',tip}];
}
export function mountCommandCenter(parent,{getProfile=()=>({}),onAction=()=>{},motion=()=>true}={}){
 const section=document.createElement('section');section.className='v116-command';section.setAttribute('aria-label','Command Center');
 section.innerHTML='<div class="v116-command-head"><small>✦ COMMAND CENTER</small><button type="button" class="v116-pause" aria-label="Pause rotation">Ⅱ</button></div><button type="button" class="v116-banner"><span class="v116-content"></span></button><div class="v116-dots" role="group" aria-label="Choose briefing"></div>';
 parent.append(section);const button=section.querySelector('.v116-banner'),content=section.querySelector('.v116-content'),pause=section.querySelector('.v116-pause'),dots=section.querySelector('.v116-dots');let index=0,manualPause=false,hover=false,touch=null,timer=null,transition=null,ignoreClick=false,items=commandItems(getProfile());
 const dialog=document.createElement('dialog');dialog.className='v116-news';dialog.innerHTML='<h2>What’s new · v1.1.8</h2>'+releases.map(([title,desc])=>'<section><b>'+brandText(title)+'</b><p>'+brandText(desc)+'</p></section>').join('')+'<button type="button" class="primary">Close</button>';document.body.append(dialog);dialog.querySelector('button').onclick=()=>dialog.close();
 const enabled=()=>!document.hidden&&!section.closest('[hidden]')&&!section.closest('[inert]')&&section.getClientRects().length>0&&!dialog.open;
 function schedule(){clearTimeout(timer);if(!manualPause&&!hover&&!section.contains(document.activeElement)&&motion()&&enabled())timer=setTimeout(()=>go(index+1),4000)}
 function paint(){items=commandItems(getProfile());const item=items[index];button.dataset.slide=item.id;content.replaceChildren();for(const [tag,text,cls] of [['small',item.tag,'v116-tag'],['strong',item.title,'v116-title'],['span',item.desc,'v116-description'],['span',item.foot+'  ›','v116-foot']]){const e=document.createElement(tag);e.className=cls;e.innerHTML=brandText(text);content.append(e)}for(const [i,d] of [...dots.children].entries())d.setAttribute('aria-current',String(i===index));}
 function go(next,animate=true){clearTimeout(transition);index=(next+4)%4;if(animate&&motion()){content.style.opacity='0';transition=setTimeout(()=>{paint();content.style.opacity='1'},150)}else{paint();content.style.opacity='1'}schedule()}
 for(let i=0;i<4;i++){const dot=document.createElement('button');dot.type='button';dot.setAttribute('aria-label','Show '+['daily challenge','release notes','quick deploy','tactical brief'][i]);dot.onclick=()=>go(i);dots.append(dot)}
 pause.onclick=()=>{manualPause=!manualPause;pause.textContent=manualPause?'▶':'Ⅱ';pause.setAttribute('aria-label',manualPause?'Resume rotation':'Pause rotation');schedule()};
 button.onclick=()=>{if(ignoreClick){ignoreClick=false;return}const item=items[index];if(item.id==='news'){dialog.showModal();schedule()}else onAction(item)};
 section.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse'){hover=true;schedule()}});section.addEventListener('pointerleave',()=>{hover=false;schedule()});
 section.addEventListener('focusin',schedule);section.addEventListener('focusout',()=>setTimeout(schedule,0));
 button.addEventListener('touchstart',e=>{touch=e.changedTouches[0].clientX;clearTimeout(timer)},{passive:true});button.addEventListener('touchend',e=>{if(touch!==null){let delta=e.changedTouches[0].clientX-touch;if(Math.abs(delta)>35){ignoreClick=true;go(index+(delta<0?1:-1));setTimeout(()=>ignoreClick=false,350)}}touch=null;schedule()},{passive:true});button.addEventListener('touchcancel',()=>{touch=null;schedule()});
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)paint();schedule()});dialog.addEventListener('close',schedule);
 const observer=new MutationObserver(schedule);observer.observe(parent.closest('#home'),{attributes:true,attributeFilter:['hidden','inert','data-page','data-setup']});observer.observe(document.body,{attributes:true,attributeFilter:['class','data-screen']});
 paint();schedule();return {refresh(){paint();schedule()},show(){schedule()}};
}
