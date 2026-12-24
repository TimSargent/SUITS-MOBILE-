export const INTRO_FIELD='introSeenV1';
const key=uid=>'suits.intro.v1.'+uid;
export const validOwner=uid=>typeof uid==='string'&&uid.length>0;
export function introSeen(profile,storage){
 const uid=profile?.accountUid;if(!validOwner(uid))return false;
 if(profile[INTRO_FIELD]===true)return true;
 try{return storage?.getItem(key(uid))==='1'}catch{return false}
}
export function markIntroSeen(profile,storage){
 const uid=profile?.accountUid;if(!validOwner(uid))return false;
 profile[INTRO_FIELD]=true;try{storage?.setItem(key(uid),'1')}catch{}return true;
}
// Merge a seen flag only within the same verified account. Older local/cloud
// snapshots must never revive the introduction for an account that dismissed it.
export function mergeIntroSeen(profile,remote,uid){
 if(!profile||!validOwner(uid)||profile.accountUid!==uid||remote?.accountUid!==uid)return;
 if(remote[INTRO_FIELD]===true)profile[INTRO_FIELD]=true;
}
export function shouldOpenIntro({profile,storage,ready,home,explicit=false,modalOpen=false}){
 return ready===true&&home===true&&!modalOpen&&validOwner(profile?.accountUid)&&(explicit||!introSeen(profile,storage));
}
