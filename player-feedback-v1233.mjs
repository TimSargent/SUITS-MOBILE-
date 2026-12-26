import {FEEDBACK_CATEGORIES,feedbackInput} from './player-feedback-contract-v1233.mjs';
export const FEEDBACK_BUTTON_LABEL='Submit Feedback';
export const FEEDBACK_SEND_LABEL='Send Feedback';
export const FEEDBACK_ICON='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 11a8 8 0 0 1-8 8H5l-3 3 2-7A8 8 0 1 1 20 11Z"/><path d="M8 10h8M8 14h5"/></svg>';
export const feedbackButtonContent=()=>FEEDBACK_ICON+'<span>'+FEEDBACK_BUTTON_LABEL+'</span>';
// The same visible label, icon, and layout as the actual Play heading, not an interactive control.
export function feedbackMenuPreview(){
 return '<div class="intro-feedback-menu" aria-label="Main menu: Play heading with Submit Feedback on the right"><div class="intro-feedback-profile"><span class="intro-feedback-avatar">♦</span><span>Commander profile<small>Rank and experience</small></span></div><div class="suits-feedback-heading"><strong>Play</strong><span class="suits-feedback-entry">'+feedbackButtonContent()+'</span></div><div class="intro-feedback-career"><strong>CAREER</strong><small>Solo gameplay</small></div><div class="intro-feedback-tabs"><b>Play</b><span>Collection</span><span>Arsenal</span><span>Profile</span></div></div>';
}
export function mountPlayerFeedback({button,dialog,owner,build,send,makeId=()=>crypto.randomUUID(),timeoutMs=15000}){
 const $=id=>dialog.querySelector('#'+id),form=$('feedback-form'),category=$('feedback-category'),title=$('feedback-title'),description=$('feedback-description'),submit=$('feedback-send'),cancel=$('feedback-cancel'),status=$('feedback-status'),done=$('feedback-done');
 let uid=null,revision=0,busy=false,attempt=null;
 category.replaceChildren(...Object.entries(FEEDBACK_CATEGORIES).map(([value,label])=>{const option=dialog.ownerDocument.createElement('option');option.value=value;option.textContent=label;return option}));
 button.innerHTML=feedbackButtonContent();
 function setBusy(value){busy=value;submit.disabled=value;cancel.disabled=value;category.disabled=value;title.disabled=value;description.disabled=value;}
 function clear(){form.reset();form.hidden=false;done.hidden=true;status.textContent='';status.dataset.kind='';setBusy(false);attempt=null;}
 function reset(){revision++;uid=null;clear();if(dialog.open)dialog.close();}
 function open(){
  const account=owner();
  if(!account||dialog.open)return false;
  if(uid!==account){revision++;clear();uid=account;}
  dialog.showModal();category.focus({preventScroll:true});return true;
 }
 function close(){if(!busy&&dialog.open){dialog.close();if(form.hidden)clear();}}
 function showStatus(message,kind=''){status.textContent=message;status.dataset.kind=kind;}
 button.addEventListener('click',open);
 cancel.addEventListener('click',close);
 done.addEventListener('click',close);
 dialog.addEventListener('cancel',event=>{event.preventDefault();close()});
 form.addEventListener('submit',async event=>{
  event.preventDefault();
  if(busy||!dialog.open||!uid||owner()!==uid)return;
  const input={category:category.value,title:title.value,description:description.value,build:build()};
  const normalized={...input,title:input.title.trim(),description:input.description.trim()};
  const key=JSON.stringify(normalized);
  if(!attempt||attempt.key!==key)attempt={key,id:makeId()};
  const payload=feedbackInput({...input,clientId:attempt.id});
  if(!payload){showStatus('Choose a category, add a short title (3–100 characters) and details (10–2400 characters).','error');return;}
  const account=uid,rev=revision;setBusy(true);showStatus('Sending feedback…');
  let timer;
  try{
   const receipt=await Promise.race([send({action:'submitPlayerFeedback',...payload},account),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('The connection timed out. Retry to send the same report safely.')),timeoutMs)})]);
   if(rev!==revision||uid!==account||owner()!==account)return;
   if(typeof receipt?.id!=='string'||!receipt.id)throw Error('Feedback was not confirmed. Please retry.');
   attempt=null;form.reset();form.hidden=true;done.hidden=false;showStatus('Thank you! Your feedback was submitted to the SUITS developers.','success');done.focus({preventScroll:true});
  }catch(error){if(rev===revision&&uid===account&&owner()===account)showStatus(error?.message||'Could not send feedback. Your draft is still here. Please retry.','error');}
  finally{clearTimeout(timer);if(rev===revision)setBusy(false);}
 });
 return {open,reset,get owner(){return uid},get busy(){return busy}};
}
