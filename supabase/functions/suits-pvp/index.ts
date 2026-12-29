import {factionPlayable,crystallineProgressText} from './faction-progression-v1221.mjs';
import {selectedDeck,normalizeDecks,DECK_FACTIONS} from './deck-loadouts-v1156.mjs';
import {startOnline,applyOnlineAction,advanceOnlineClock,onlineStatus,onlineView,ONLINE_CORE_VERSION,forfeitOnline} from './pvp-core-adapter-v1115.mjs';
import {ALL_FACTIONS} from './suits-core.mjs';
import {handleCoreLab} from './shared-core-lab.mjs';
import {applyActive} from './active-action.mjs';
import {handleLab} from './test-lab.mjs';
import {probeMultiplayer} from './production-health.mjs';
import {ownedCatalog,matchAllows,markCatalog} from './arsenal-ownership-v1116.mjs';
import {startClock,advanceClock,due,afterAction,clockStatus,proceedResolve} from './pvp-clock-v1087.mjs';
import {publicFieldEffects} from './field-effect-rules-v1076.mjs';
import {beginTrace,trace} from './match-replay-v1075.mjs';
import {start,play,buy,next,ready,prepare,shopFor,factions,socialFactions,deploymentLimit,infiltrationShop,infiltrationTarget,useInfiltration} from './engine.mjs';
const url=Deno.env.get('SUPABASE_URL')!,admin=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,anon=Deno.env.get('SUPABASE_ANON_KEY')!;
const origins=['https://playsuits.app','https://timsargent.github.io'];
const rng=()=>crypto.getRandomValues(new Uint32Array(1))[0]/4294967296;
async function db(path:string,method='GET',body?:unknown,prefer='return=representation'){const r=await fetch(url+'/rest/v1/'+path,{method,headers:{apikey:admin,Authorization:'Bearer '+admin,'Content-Type':'application/json',Prefer:prefer},body:body===undefined?undefined:JSON.stringify(body)});if(!r.ok)throw new Error('Database request failed');return await r.json().catch(()=>null)}
const build=(v:unknown)=>typeof v==='string'&&/^\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(v)?v:null;
const uuid=(x:unknown)=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(x);
const shared=(s:any)=>s?.engineVersion===ONLINE_CORE_VERSION;
const matchStatus=(s:any)=>shared(s)?onlineStatus(s):clockStatus(s);
const compatible=(b:any)=>b?.sharedEngineClient===true&&typeof b?.build==='string'&&/^\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(b.build)&&b.build.split('.').reduce((n:number,x:string)=>n*1000+Number(x),0)>=1001025;
async function advanceRow(m:any){
 if(m.status!=='active'||!due(m.state,Date.now()))return m;
 const s=m.state,now=Date.now();
 if(!(shared(s)?advanceOnlineClock(s,now,rng):advanceClock(s,now,rng)))return m;
 const changed=await db('suits_pvp_matches?id=eq.'+m.id+'&version=eq.'+m.version+'&status=eq.active','PATCH',{state:s,status:matchStatus(s),version:m.version+1,updated_at:new Date(now).toISOString()});
 if(changed.length)return changed[0];
 const fresh=await db('suits_pvp_matches?id=eq.'+m.id);
 return fresh[0]||m;
}
async function sweep(){
 const now=new Date().toISOString();
 const rows=await db('suits_pvp_matches?status=eq.active&'+encodeURIComponent('state->clock->>deadline')+'=lte.'+encodeURIComponent(now)+'&limit=100');
 const results=await Promise.allSettled(rows.map(advanceRow));
 const failures=results.filter(r=>r.status==='rejected').length;
 if(failures)console.error('PvP timer sweep failures',failures);
 return {processed:rows.length,failures};
}
const progressionProfile=async(user:string)=>({progression:await db('rpc/suits_progression_for','POST',{p_user:user})});
const allowedFaction=(f:unknown,ranked:boolean)=> (ranked?factions:ALL_FACTIONS).includes(f as string);
function view(m:any,uid:string){const i=m.p1===uid?0:1,s=m.state;return {id:m.id,status:m.status,serverNow:Date.now(),ranked:s.ranked===true,version:m.version,me:i,p1:m.p1,p2:m.p2,created_at:m.created_at,state:m.status==='pending'?{faction:s.faction,sharedEngineClient:s.sharedEngineClient===true}:shared(s)?onlineView(s,i,Date.now()):s.players?{cfg:{cpEconomy:s.cfg?.cpEconomy,fogOfWar:!!s.cfg?.fogOfWar,smallStraightBonus:s.cfg?.smallStraightBonus},round:s.round,turn:s.turn,phase:s.phase,clock:s.clock,winner:s.winner,endReason:s.endReason,result:s.result,fieldEffects:publicFieldEffects(s),choices:s.choices,prepared:s.prepared,infiltrationSwap:s.infiltrationSwap,aftonEvents:s.aftonEvents,players:s.players.map((p:any,j:number)=>({faction:p.faction,life:p.life,cp:p.cp,played:p.played,handCount:p.hand.length,deploymentLimit:j!==i&&p.ability==='full-offensive'&&p.played.length<=3?3:deploymentLimit(p),lossStreak:p.lossStreak,alienTier:p.alienTier,extraPlayTriggers:p.extraPlayTriggers,...(s.phase==='play'&&p.ability==='swarm-ascendancy'&&(i===j||p.played.some((r:any)=>r===106))?{swarmActive:true}:{}),...(i===j?{hand:p.hand,ability:p.ability,target:p.target,remaining:p.remaining,revealed:p.revealed,intelInitial:p.intelInitial,discard:p.discard,infiltrationTarget:infiltrationTarget(s,i),infiltrationRefunded:!!p.infiltrationRefunded,swarmRefunded:!!p.swarmRefunded,shop:markCatalog(s,i,[...shopFor(p.faction,s.cfg),...([infiltrationShop(s,i)].filter(Boolean))])}:{})}))}:null}}
Deno.serve(async(req:Request)=>{const origin=req.headers.get('Origin')||'';const headers={'Content-Type':'application/json','Cache-Control':'no-store','Vary':'Origin','Access-Control-Allow-Origin':origins.includes(origin)?origin:'https://playsuits.app','Access-Control-Allow-Headers':'authorization,apikey,content-type,x-client-info','Access-Control-Allow-Methods':'POST, OPTIONS'};const reply=(x:unknown,status=200)=>new Response(JSON.stringify(x),{status,headers});if(origin&&!origins.includes(origin))return reply({error:'Origin denied'},403);if(req.method==='OPTIONS')return new Response(null,{headers});if(req.method==='GET'&&new URL(req.url).pathname.endsWith('/suits-pvp/health')){const health=await probeMultiplayer(db);return reply(health.body,health.status);}if(req.method!=='POST')return reply({error:'Method not allowed'},405);
try{const worker=req.headers.get('x-suits-clock-token');
if(worker){if(origin||worker.length>160||!await db('rpc/suits_pvp_clock_authorized','POST',{p_token:worker}))return reply({error:'Denied'},403);return reply(await sweep());}
const auth=req.headers.get('Authorization');if(!auth)return reply({error:'Sign in first'},401);const ar=await fetch(url+'/auth/v1/user',{headers:{apikey:anon,Authorization:auth}});if(!ar.ok)return reply({error:'Sign in again'},401);const u=await ar.json();if(u.is_anonymous||!u.email_confirmed_at)return reply({error:'Verified account required'},403);const uid=u.id;const own=await db('suits_accounts?user_id=eq.'+uid+'&select=screen_name');if(!own.length)return reply({error:'Reserve your screen name first'},403);
const b=await req.json();if(b?.action==='recall-deploy')return reply({error:'Card deployment is final'},400);if(typeof b?.action==='string'&&b.action.startsWith('core-lab-')){if(await db('rpc/suits_dev_room_access','POST',{p_user:uid})!==true)return reply({error:'Private development tool'},403);return await handleCoreLab(b,uid,db,reply,rng);}if(typeof b?.action==='string'&&b.action.startsWith('lab-')){if(await db('rpc/suits_dev_room_access','POST',{p_user:uid})!==true)return reply({error:'Private development tool'},403);return await handleLab(b,uid,db,reply,rng,(row:any)=>({...view({...row,p1:uid,p2:'stratos-test-opponent',status:clockStatus(row.state)},uid),opponent:'STRATOS',testMatch:true,playerPlaytest:row.state.labPlayerView===true}));}const scope='or=(p1.eq.'+uid+',p2.eq.'+uid+')';const now=new Date().toISOString();if(b.action==='lobby'){await db('suits_pvp_presence?on_conflict=user_id','POST',{user_id:uid,seen_at:now},'resolution=merge-duplicates,return=minimal');const cutoff=new Date(Date.now()-45000).toISOString();const recent=await db('suits_pvp_presence?seen_at=gte.'+encodeURIComponent(cutoff)+'&select=user_id');const matches=await db('suits_pvp_matches?'+scope+'&status=in.(pending,active,finished)&order=updated_at.desc&limit=30');const active=await db('suits_pvp_matches?status=eq.active&select=p1,p2');const ids=[...new Set([...recent.map((p:any)=>p.user_id),...matches.flatMap((m:any)=>[m.p1,m.p2])])];const names=ids.length?await db('suits_accounts?user_id=in.('+ids.join(',')+')&select=user_id,screen_name'):[];const skillRows=ids.length?await db('suits_skill?user_id=in.('+ids.join(',')+')&select=*'):[];const skill=(id:string)=>skillRows.find((p:any)=>p.user_id===id)||null;const name=(id:string)=>names.find((p:any)=>p.user_id===id)?.screen_name||'Commander';return reply({uid,skill:skill(uid),online:recent.map((p:any)=>({id:p.user_id,name:name(p.user_id),skill:skill(p.user_id),busy:active.some((m:any)=>m.p1===p.user_id||m.p2===p.user_id)})),matches:matches.filter((m:any)=>m.status!=='pending'||Date.now()-Date.parse(m.created_at)<300000).map((m:any)=>({...view(m,uid),opponent:name(m.p1===uid?m.p2:m.p1)}))})}
if(b.action==='challenge'){if(!compatible(b))return reply({error:'Refresh SUITS to v1.1.25 or later before starting multiplayer.'},409);if(!uuid(b.target)||b.target===uid||!allowedFaction(b.faction,b.ranked===true))return reply({error:'Invalid challenge'},400);if(b.faction==='Crystalline'){const p=await progressionProfile(uid);if(!factionPlayable(p,b.faction))return reply({error:crystallineProgressText(p)},403);}const target=await db('suits_pvp_presence?user_id=eq.'+b.target+'&seen_at=gte.'+encodeURIComponent(new Date(Date.now()-45000).toISOString()));if(!target.length)return reply({error:'Player is offline'},409);const existing=await db('suits_pvp_matches?'+scope+'&status=in.(pending,active)&select=id,status,created_at');if(existing.some((m:any)=>m.status==='active'||Date.now()-Date.parse(m.created_at)<300000))return reply({error:'Finish or cancel your existing challenge first'},409);const rows=await db('suits_pvp_matches','POST',{p1:uid,p2:b.target,status:'pending',state:{faction:b.faction,deckId:typeof b.deckId==='string'?b.deckId.slice(0,80):null,sharedEngineClient:true,physicalIdentityClient:b.physicalIdentity===1,clientBuild:build(b.build),infiltrationClient:b.infiltrationClient===true,forfeitClient:b.forfeitClient===true,timerClient:b.timerClient===true,specialFactionsClient:b.specialFactionsClient===true,resolveProceedClient:b.resolveProceedClient===true,smallStraightClient:b.smallStraightClient===true,smallStraight18Client:b.smallStraight18Client===true,aftonAbilitiesClient:b.aftonAbilitiesClient===true,ranked:b.ranked===true&&b.infiltrationClient===true}});return reply({match:view(rows[0],uid)})}
if(!uuid(b.id))return reply({error:'Invalid match'},400);if(b.action==='check-in'||b.action==='forfeit'){
const existing=await db('suits_pvp_matches?id=eq.'+b.id+'&'+scope);
if(!existing.length)return reply({error:'Match not found'},404);
if(existing[0].state?.clock){
 const timed=await advanceRow(existing[0]);
 if(b.action==='check-in'||timed.status==='finished'||timed.state.phase==='end')return reply({match:view(timed,uid)});
 if(shared(timed.state)){const side=timed.p1===uid?0:1;if(!forfeitOnline(timed.state,side,Date.now()))return reply({error:'Only an active match can be forfeited'},409);const ended=await db('suits_pvp_matches?id=eq.'+timed.id+'&version=eq.'+timed.version+'&status=eq.active','PATCH',{state:timed.state,status:onlineStatus(timed.state),version:timed.version+1,updated_at:now});if(!ended.length)return reply({error:'Match updated; try again'},409);return reply({match:view(ended[0],uid)});}
}

const seen=await db('rpc/suits_pvp_check_in','POST',{p_match:b.id,p_user:uid,p_leave:b.action==='forfeit'});
if(!seen.length)return reply({error:'Match not found'},404);
if(b.action==='forfeit'&&seen[0].status!=='finished')return reply({error:'Only an active match can be forfeited'},409);
return reply({match:view(seen[0],uid)});
}
const rows=await db('suits_pvp_matches?id=eq.'+b.id+'&'+scope);if(!rows.length)return reply({error:'Match not found'},404);const m=await advanceRow(rows[0]),i=m.p1===uid?0:1;let s=m.state,status=m.status;let heartbeat={};if(b.action==='get')return reply({match:view(m,uid)});
// Proceed is idempotent and scoped to one completed round. Retry version-CAS races
// so simultaneous presses by both players are not lost.
if(b.action==='resolve-proceed'){
 if(!Number.isInteger(b.round))return reply({error:'Invalid round'},400);
 let latest=m;
 for(let tries=0;tries<4;tries++){
  latest=await advanceRow(latest);
  const st=latest.state,ts=Date.now();
  if(latest.status!=='active'||!(shared(st)?applyOnlineAction(st,i,b,rng,ts):proceedResolve(st,i,b.round,ts)))return reply({match:view(latest,uid)});
  const updated=await db('suits_pvp_matches?id=eq.'+latest.id+'&version=eq.'+latest.version+'&status=eq.active','PATCH',{state:st,status:matchStatus(st),version:latest.version+1,updated_at:new Date(ts).toISOString()});
  if(updated.length)return reply({match:view(updated[0],uid)});
  const fresh=await db('suits_pvp_matches?id=eq.'+b.id+'&'+scope);if(!fresh.length)return reply({error:'Match not found'},404);latest=fresh[0];
 }
 return reply({error:'Match updated; tap Proceed again'},409);
}
if(b.version!==m.version)return reply({error:'Match updated; try again'},409);
if(status==='pending'){if(Date.now()-Date.parse(m.created_at)>300000)return reply({error:'Challenge expired'},409);if(b.action==='accept'&&i===1){const ranked=s.ranked===true;if(!compatible(b)||s.sharedEngineClient!==true)return reply({error:'Both players must refresh to v1.1.25 or later. Cancel old invitations and challenge again.'},409);if(!allowedFaction(s.faction,ranked)||!allowedFaction(b.faction,ranked))return reply({error:'Invalid faction. Ranked Warfare is human only.'},400);if(ranked&&b.ranked!==true)return reply({error:'Accept as a ranked match to confirm'},400);if(ranked&&b.infiltrationClient!==true)return reply({error:'Refresh the game before accepting a ranked match'},400);if(ranked){const cutoff=encodeURIComponent(new Date(Date.now()-86400000).toISOString());const pair=await db('suits_skill_results?or=(and(p1.eq.'+m.p1+',p2.eq.'+m.p2+'),and(p1.eq.'+m.p2+',p2.eq.'+m.p1+'))&played_at=gt.'+cutoff+'&select=match_id');if(pair.length>=3)return reply({error:'Ranked limit: three matches per opponent per 24 hours. Try Social.'},409)}if(s.forfeitClient===true&&b.forfeitClient===true)heartbeat={p1_battle_seen:now,p2_battle_seen:now};const clientBuilds=[build(s.clientBuild),build(b.build)];const fs=[s.faction,b.faction];const profiles=await Promise.all([m.p1,m.p2].map(progressionProfile));for(let j=0;j<2;j++){if(!factionPlayable(profiles[j],fs[j]))return reply({error:(j===i?'Your':'Opponent’s')+' Crystalline faction is locked. '+(j===i?crystallineProgressText(profiles[j]):'Choose an eligible faction.')},403);}const rows=await db('suits_deck_loadouts?user_id=in.('+m.p1+','+m.p2+')&select=user_id,data');const loadouts=[m.p1,m.p2].map((id,j)=>DECK_FACTIONS.includes(fs[j])?selectedDeck(rows.find((x:any)=>x.user_id===id)?.data,fs[j],j===0?s.deckId:b.deckId,profiles[j]):{id:'starter:'+fs[j],name:fs[j],faction:fs[j],abilities:[]});s=startOnline(fs,{ranked,loadouts,physicalIdentity:s.physicalIdentityClient===true&&b.physicalIdentity===1?1:0,universal:clientBuilds.every(v=>typeof v==='string'&&v.split('.').reduce((n,x)=>n*1000+Number(x),0)>=1001055),aftonExpanded:clientBuilds.every(v=>typeof v==='string'&&v.split('.').reduce((n,x)=>n*1000+Number(x),0)>=1001054),profiles},rng,Date.now());s.cardLoadoutIds=loadouts.map(d=>d.id);s.clientBuilds=clientBuilds;s.rewardCustomDeck=loadouts?loadouts.map(d=>!d.id.startsWith('starter:')):[false,false];beginTrace(s,'1.1.25');status='active'}else if(b.action==='decline'&&i===1)status='declined';else if(b.action==='cancel'&&i===0)status='cancelled';else return reply({error:'Invalid invitation action'},400)}
else if(status==='active'){if(shared(s)){if(!compatible(b))return reply({error:'Refresh SUITS to continue this shared-engine match.'},409);if(!applyOnlineAction(s,i,b,rng,Date.now()))return reply({error:'Invalid or expired match action'},409);status=onlineStatus(s);}else{const result=applyActive(s,i,b,rng);if(result.error)return reply({error:result.error},result.code);status=result.status;}}else return reply({error:'Match closed'},409);
const changed=await db('suits_pvp_matches?id=eq.'+m.id+'&version=eq.'+m.version,'PATCH',{...heartbeat,state:s,status,version:m.version+1,updated_at:now});if(!changed.length)return reply({error:'Match updated; try again'},409);return reply({match:view(changed[0],uid)});
}catch(e){console.error('PvP request failed',e instanceof Error?e.message:'unknown');return reply({error:'Multiplayer temporarily unavailable'},503)}});


