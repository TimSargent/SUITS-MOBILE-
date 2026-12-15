// Account-specific cosmetic preference. User metadata is never used for authorization.
export function advisorFromUser(user){return user?.user_metadata?.suits_stratos_advisor!==false}
export function createAdvisorPreference(api,{onChange=()=>{},onError=()=>{}}={}){
 let enabled=true,ready=false,pending=false,revision=0;
 return {get enabled(){return enabled},get ready(){return ready},get pending(){return pending},async load(){const rev=++revision;try{const u=await api.user();if(rev!==revision)return;enabled=advisorFromUser(u);ready=true;onChange()}catch(e){if(rev===revision){ready=true;onError(e);onChange()}}},async toggle(){if(pending)return;const previous=enabled,rev=++revision;enabled=!enabled;pending=true;onChange();try{await api.setAdvisorPreference(enabled)}catch(e){if(rev===revision){enabled=previous;onError(e)}}finally{if(rev===revision){pending=false;onChange()}}},reset(){revision++;enabled=true;ready=false;pending=false;onChange()}};
}
