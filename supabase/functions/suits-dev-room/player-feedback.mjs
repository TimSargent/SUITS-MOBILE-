import {feedbackInput,feedbackOffset} from './player-feedback-contract-v1233.mjs';
// The parent function has already verified the bearer token and confirmed the account.
// Only submit is reachable before the existing Dev Room access check.
export async function submitPlayerFeedback(body,uid,rpc,reply){
 const v=feedbackInput(body);
 if(!v)return reply({error:'Choose a category, enter a title (3–100 characters) and details (10–2400 characters).'},400);
 const result=await rpc('submit_player_feedback',uid,{p_client_id:v.clientId,p_category:v.category,p_title:v.title,p_description:v.description,p_build:v.build});
 if(result?.id)return reply({id:result.id});
 if(result?.error==='forbidden')return reply({error:'A verified, claimed SUITS account is required.'},403);
 if(result?.error==='limit')return reply({error:'Feedback limit reached (10 submissions in 24 hours). Please try again tomorrow.'},429);
 if(result?.error==='conflict')return reply({error:'This submission was already used. Please close and reopen the form.'},409);
 return reply({error:'Feedback could not be accepted. Check your details and try again.'},400);
}
export async function listPlayerFeedback(body,uid,rpc,reply){
 const offset=feedbackOffset(body);
 if(offset===null)return reply({error:'Invalid feedback page.'},400);
 const result=await rpc('list_player_feedback',uid,{p_offset:offset});
 return result?reply(result):reply({error:'Dev Room access is required.'},403);
}
