import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {accounts} from './accounts-v070.mjs';
import {passwordFeedback,validSignupEmail,checkSignupInput,assertEmailSignup,authErrorMessage} from './signup-form-v1187.mjs';
const storage=()=>{const m=new Map;return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)}};
test('password feedback distinguishes insufficient, unmatched and matching input',()=>{
 assert.equal(passwordFeedback('short','short').kind,'neutral');
 assert.equal(passwordFeedback('strongpass','').kind,'neutral');
 assert.equal(passwordFeedback('strongpass','otherpass').kind,'error');
 assert.equal(passwordFeedback('strongpass','strongpass').kind,'success');
});
test('email and password guard rejects blank and malformed registrations before network',async()=>{
 let count=0;const client=accounts(storage(),()=>{},async()=>{count++;throw Error('unexpected fetch')});
 for(const email of ['','invalid','foo@','foo@bar','foo @example.com']){assert.equal(validSignupEmail(email),false);await assert.rejects(()=>client.signup(email,'strongpass','Tester','Diamonds'),/valid email/);}
 await assert.rejects(()=>client.signup('foo@example.com','short','Tester','Diamonds'),/8 characters/);
 await assert.rejects(()=>client.resend(''),/valid email/);
 assert.equal(count,0);
});
test('valid signup and resend preserve verification route and submit exact email',async()=>{
 const requests=[];const client=accounts(storage(),()=>{},async(url,options)=>{
  requests.push([url,JSON.parse(options.body)]);
  return {ok:true,json:async()=>({id:'test-user',email:'foo@example.com',is_anonymous:false})};
 });
 await client.signup(' foo@example.com ','strongpass','Tester','Diamonds');
 await client.resend('foo@example.com');
 assert.match(requests[0][0],/\/auth\/v1\/signup\?redirect_to=/);
 assert.match(requests[1][0],/\/auth\/v1\/resend\?redirect_to=/);
 assert.equal(requests[0][1].email,'foo@example.com');assert.equal(requests[0][1].password,'strongpass');
 assert.equal(requests[0][1].data.suits_screen_name,'Tester');assert.equal(requests[1][1].type,'signup');
});
test('unexpected anonymous or blank response is not a successful email registration',async()=>{
 for(const response of [{user:{id:'guest',is_anonymous:true}},{id:'guest'},{},null]){
  const client=accounts(storage(),()=>{},async()=>({ok:true,json:async()=>response}));
  await assert.rejects(()=>client.signup('foo@example.com','strongpass','Tester','Diamonds'),/not confirmed/);
 }
 assert.doesNotThrow(()=>assertEmailSignup({id:'test-user',email:'foo@example.com'}));
});
test('rate limit and email-not-confirmed feedback remain useful',()=>{
 assert.match(authErrorMessage({status:429}),/Wait a minute/);
 assert.match(authErrorMessage({code:'email_not_confirmed'}),/not verified/);
});
test('production form wires accessible toggles, live feedback and preserves failed passwords',()=>{
 const html=readFileSync(new URL('./accounts-v070.html',import.meta.url),'utf8');
 assert.match(html,/type="button" class="password-toggle" aria-label="Show password"/);
 assert.match(html,/aria-controls="account-confirm"/);
 assert.match(html,/id="password-match-status" role="status" aria-live="polite"/);
 assert.match(html,/requireEmail\(\);validPass\(\);await requestMail\(\x27signup\x27,em,\(\)=>syncCloud\.signup/);
 assert.match(html,/if\(completed\)passwordControls\.clear\(\);else\{passwordControls\.conceal\(\);passwordControls\.update\(\)\}/);
 assert.match(html,/guardResend\(address\);[\s\S]*?await request\(\)/);
 assert.match(html,/data-version="\d+\.\d+\.\d+"/);
});

test('password controls toggle independently, update feedback, reset on mode changes',async()=>{
 const {mountPasswordControls}=await import('./signup-form-v1187.mjs');
 class Input extends EventTarget{
  constructor(){super();this.type='password';this.value='';this.hidden=false;this.attributes=new Map;this.button=new Button;this.parentElement={hidden:false,querySelector:()=>this.button};}
  setAttribute(key,value){this.attributes.set(key,value)}removeAttribute(key){this.attributes.delete(key)}
  change(value){this.value=value;this.dispatchEvent(new Event('input'))}
 }
 class Button extends EventTarget{
  constructor(){super();this.attrs=new Map}
  setAttribute(key,value){this.attrs.set(key,value)}
  click(){this.dispatchEvent(new Event('click'))}
 }
 const password=new Input,confirm=new Input,status={hidden:true,dataset:{},textContent:''};
 const controls=mountPasswordControls({querySelector:()=>status},password,confirm);
 password.change('testpass123');confirm.change('wrong');
 assert.equal(status.dataset.kind,'error');assert.equal(confirm.attributes.get('aria-invalid'),'true');
 password.button.click();assert.equal(password.type,'text');assert.equal(confirm.type,'password');
 confirm.button.click();assert.equal(confirm.type,'text');
 controls.conceal();assert.equal(password.type,'password');assert.equal(confirm.type,'password');
 assert.equal(password.value,'testpass123');assert.equal(confirm.value,'wrong');
 confirm.change('testpass123');assert.equal(status.dataset.kind,'success');assert.equal(confirm.attributes.get('aria-invalid'),'false');
 confirm.hidden=true;controls.syncMode();assert.equal(confirm.parentElement.hidden,true);assert.equal(status.hidden,true);assert.equal(confirm.attributes.has('aria-invalid'),false);
 controls.clear();assert.equal(password.value,'');assert.equal(confirm.value,'');
});

test('existing emails have clear recovery instructions without changing account data',()=>{
 for(const e of [{code:'user_already_exists'},{code:'email_exists'},{message:'Email is already claimed'}])assert.match(authErrorMessage(e),/Resend verification email or Forgot password/);
 const html=readFileSync(new URL('./accounts-v070.html',import.meta.url),'utf8');assert.match(html,/accountMode==='email-login'&&e\?\.code==='email_not_confirmed'/);assert.match(html,/account-resend'\)\.onclick=performResend/);
});
