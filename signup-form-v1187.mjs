// Registration UX and input guards. No secrets or passwords are persisted.
export const MIN_PASSWORD_LENGTH=8;
export function validSignupEmail(value){
 return typeof value==='string'&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim())&&value.trim().length<=254;
}
export function passwordFeedback(password,confirmation){
 if(password.length<MIN_PASSWORD_LENGTH)return {kind:'neutral',message:'Use at least 8 characters.'};
 if(!confirmation)return {kind:'neutral',message:'Re-enter your password to confirm.'};
 if(password!==confirmation)return {kind:'error',message:'Passwords do not match.'};
 return {kind:'success',message:'✓ Passwords match'};
}
export function checkSignupInput(email,password){
 if(!validSignupEmail(email))throw Error('Enter a valid email address.');
 if(typeof password!=='string'||password.length<MIN_PASSWORD_LENGTH)throw Error('Password must contain at least 8 characters.');
}
export function assertEmailSignup(result){
 const user=result?.user??result;
 if(!user?.id||user.is_anonymous===true||!user.email)throw Error('Email registration was not confirmed by the server. Check your address and try again.');
}
export function authErrorMessage(error){
 if(error?.code==='over_email_send_rate_limit'||error?.code==='over_request_rate_limit'||error?.status===429){const seconds=Number(error.retryAfterSeconds);return Number.isFinite(seconds)&&seconds>60?'Too many email requests. Wait '+Math.ceil(seconds/60)+' minutes before trying again.':'Too many requests. Wait a minute before trying again.';}
 if(['otp_expired','otp_disabled','invalid_otp','flow_state_expired','flow_state_not_found'].includes(error?.code))return 'This email code or link is invalid or expired. Request a new email and use the latest message.';
 if(error?.code==='email_address_not_authorized'||error?.code==='email_provider_disabled'||/error sending (?:confirmation|recovery|email)|smtp|unable to send email|failed to send (?:email|confirmation|recovery)/i.test(error?.message||''))return 'SUITS could not send the email. Check your address and try again later. If the problem continues, contact SUITS support.';
 if(error?.network===true)return 'Could not confirm the request. Check your connection. If you requested an email, check your inbox and spam before retrying.';
 if(['user_already_exists','email_exists'].includes(error?.code)||/email (?:is )?already (?:claimed|registered|exists)|user already registered/i.test(error?.message||''))return 'If you registered this email before, use Resend verification email or Forgot password instead of creating another account.';
 if(error?.code==='email_not_confirmed')return 'Your email is not verified yet. Request a new verification link if you did not receive it.';
 return error?.message||'Account operation failed. Please try again.';
}
export function mountPasswordControls(form,password,confirmation){
 const status=form.querySelector('#password-match-status');
 const controls=[password,confirmation].map(input=>{
  const wrapper=input.parentElement,button=wrapper.querySelector('button');
  function conceal(){input.type='password';button.setAttribute('aria-label','Show '+(input===password?'password':'confirmation password'));button.setAttribute('aria-pressed','false')}
  button.addEventListener('click',()=>{
   if(input.type==='password'){input.type='text';button.setAttribute('aria-label','Hide '+(input===password?'password':'confirmation password'));button.setAttribute('aria-pressed','true')}
   else conceal();
  });
  return {input,wrapper,conceal};
 });
 function update(){
  status.hidden=confirmation.hidden;
  const feedback=passwordFeedback(password.value,confirmation.value);
  status.dataset.kind=feedback.kind;
  status.textContent=feedback.message;
  if(confirmation.hidden||!confirmation.value)confirmation.removeAttribute('aria-invalid');
  else confirmation.setAttribute('aria-invalid',String(password.value!==confirmation.value));
 }
 function conceal(){for(const control of controls)control.conceal()}
 function syncMode(){for(const control of controls){control.wrapper.hidden=control.input.hidden;control.conceal()}update()}
 function clear(){password.value='';confirmation.value='';conceal();update()}
 password.addEventListener('input',update);
 confirmation.addEventListener('input',update);
 syncMode();
 return {update,conceal,syncMode,clear};
}
