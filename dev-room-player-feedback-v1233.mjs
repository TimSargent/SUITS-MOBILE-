import {FEEDBACK_CATEGORIES} from './player-feedback-contract-v1233.mjs';
const PAGE_SIZE=50;
export function installPlayerFeedbackInbox({getApi,isOpen,onError=()=>false,doc=document}){
 const $=id=>doc.getElementById(id),list=$('player-feedback-list'),status=$('player-feedback-status'),previous=$('player-feedback-prev'),next=$('player-feedback-next'),refresh=$('player-feedback-refresh'),count=$('player-feedback-count');
 let offset=0,generation=0,busy=false,total=0;
 function text(tag,content,klass){const node=doc.createElement(tag);node.textContent=content;if(klass)node.className=klass;return node;}
 function card(item){
  const node=doc.createElement('article');node.className='player-feedback-card';
  const head=doc.createElement('div');head.className='player-feedback-meta';
  head.append(text('span',Object.hasOwn(FEEDBACK_CATEGORIES,item.category)?FEEDBACK_CATEGORIES[item.category]:'Other feedback','player-feedback-category'),text('span',new Date(item.createdAt).toLocaleString()));
  node.append(head,text('h3',item.title),text('p','From '+item.author+' · v'+item.build,'muted'),text('p',item.description,'player-feedback-body'));
  return node;
 }
 function controls(){previous.disabled=busy||offset===0;next.disabled=busy||offset+PAGE_SIZE>=total;refresh.disabled=busy;}
 function reset(){generation++;offset=0;total=0;busy=false;list.replaceChildren();count.textContent='';status.textContent='';controls();}
 async function load(target=offset){
  if(!isOpen()||busy)return;
  busy=true;const rev=generation;controls();status.textContent='Loading feedback…';
  try{
   const result=await getApi().devRoom({action:'listPlayerFeedback',offset:target});
   if(rev!==generation||!isOpen())return;
   if(!Number.isSafeInteger(result?.total)||result.total<0||!Array.isArray(result.items))throw Error('Invalid inbox response');
   total=result.total;offset=target;list.replaceChildren(...result.items.map(card));
   count.textContent=total===0?'0 submissions':total+' submission'+(total===1?'':'s');
   status.textContent=total===0?'No player feedback yet.':result.items.length===0?'No submissions on this page. Refresh to see the newest reports.':(offset+1)+'–'+(offset+result.items.length)+' of '+total;
  }catch(error){if(rev===generation&&!onError(error))status.textContent='Could not load player feedback. Refresh to try again.';}
  finally{if(rev===generation){busy=false;controls();}}
 }
 previous.addEventListener('click',()=>void load(Math.max(0,offset-PAGE_SIZE)));
 next.addEventListener('click',()=>void load(offset+PAGE_SIZE));
 refresh.addEventListener('click',()=>void load(0));
 controls();
 return {load,reset};
}
