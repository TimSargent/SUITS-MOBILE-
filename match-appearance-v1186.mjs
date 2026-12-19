// Public card cosmetics are a server-projected view of actual revealed slots.
// Do not use these rows as inventory, ownership entitlements or XP observations.
export function createMatchAppearance(api,mode){
 let matchId=null,result=null,requested=null,sequence=0;
 return {
  refresh(view,changed){
   if(!view||!view.id||!Number.isInteger(view.version))return;
   if(matchId!==view.id){matchId=view.id;result=null;requested=null;sequence++}
   const version=view.version;
   if(requested===version)return;
   requested=version;const token=++sequence,id=matchId;
   void api.revealedMatchCollectibles(mode,id).then(data=>{
    if(token!==sequence||id!==matchId)return;
    if(!data||!Array.isArray(data.slots)||!Number.isInteger(data.version)||!Number.isInteger(data.round))return;
    const before=JSON.stringify(result?.slots??[]),beforeRound=result?.round,beforeVersion=result?.version;
    result=data;
    if(before!==JSON.stringify(data.slots)||beforeRound!==data.round||(beforeVersion!==data.version&&data.slots.length>0))changed?.();
   }).catch(()=>{if(token===sequence)requested=null});
  },
  get(view,seat,slot,rank){
   if(view?.id!==matchId||result?.round!==view.round||!Array.isArray(result?.slots))return null;
   // A response may race a newer public state. Never apply future cosmetics to
   // an earlier state; preserve only already revealed, unchanged slot/rank pairs.
   if(result.version>view.version||(view.strict&&result.version!==view.version))return null;
   return result.slots.find(x=>x.seat===seat&&x.slot===slot&&x.rank===rank)?.appearance??null;
  },
  reset(){matchId=null;result=null;requested=null;sequence++}
 }
}
