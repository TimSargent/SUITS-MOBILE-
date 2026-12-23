// Account-only presentation states; onboarding/tutorial starts elsewhere.
const views=Object.freeze({
 'email-login':{title:'Sign in',description:'Continue to your SUITS account.',fields:['email','password'],submit:'Sign in',switch:'Create account',alternate:'Use callsign instead',reset:true,resend:true},
 login:{title:'Sign in with callsign',description:'Use your existing SUITS callsign and password.',fields:['name','password'],submit:'Sign in',switch:'Create account',alternate:'Use email instead',reset:true,legacy:true},
 register:{title:'Create account',description:'Use an email you can access to secure your collection.',fields:['email','password','confirm'],submit:'Create account',switch:'Back to sign in',privacy:true},
 'await-link':{title:'Check your email',description:'Open the verification link, then return to SUITS. No code is required.',fields:[],submit:'I’ve verified — sign in',switch:'Use a different email',destination:true,resend:true,code:true},
 verify:{title:'Verify email',description:'Enter the code if your email contains one, or open its verification link.',fields:['email','code'],submit:'Verify email',switch:'Back to sign in',resend:true},
 claim:{title:'Choose your callsign',description:'Email verified. Choose your public player name to finish setting up your account.',fields:['name'],submit:'Finish account setup',switch:'Sign out'},
 reset:{title:'Reset password',description:'We’ll send recovery instructions to your account email.',fields:['email'],submit:'Send recovery email',switch:'Back to sign in'},
 'reset-sent':{title:'Check your email',description:'Open the recovery link to set a new password. If the address belongs to an account, a recovery message should arrive.',fields:[],submit:'Back to sign in',destination:true,code:true},
 recovery:{title:'Reset password',description:'Enter your recovery code and choose a new password.',fields:['email','code','password','confirm'],submit:'Reset password',switch:'Back to sign in'},
 'new-password':{title:'Set a new password',description:'Choose a new password for your existing account.',fields:['password','confirm'],submit:'Update password',switch:'Sign out'},
 resend:{title:'Resend verification',description:'Enter the email you originally registered with.',fields:['email'],submit:'Send verification email',switch:'Back to sign in'},
 upgrade:{title:'Recover existing profile',description:'Verify your email without creating a new account. Keep this original browser session.',fields:['email'],submit:'Send verification email',switch:'Back to sign in'},
 'upgrade-password':{title:'Secure existing profile',description:'Choose your callsign and a password to preserve your original progress.',fields:['name','password','confirm'],submit:'Save account',switch:'Back to sign in',factions:true},
 'setup-retry':{title:'Finish account setup',description:'Your email is verified. Retry loading your profile and starter collection.',fields:[],submit:'Retry setup',switch:'Sign out'},
});
export function accountView(mode){return views[mode]||views['email-login']}
export function resendSeconds(last,address,now=Date.now()){
 const normalized=String(address||'').trim().toLowerCase();
 return normalized&&last?.address===normalized?Math.max(0,Math.ceil((60000-(now-last.at))/1000)):0;
}
export function callsignError(error){return error?.accountStep==='claim'&&(error.status===400||error.status===409)}
export function validCallsign(name){return typeof name==='string'&&/^[A-Za-z0-9_ -]{3,24}$/.test(name.trim())&&name.trim().toLowerCase()!=='guest'}
