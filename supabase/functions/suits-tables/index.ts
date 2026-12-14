import { startTableMatch,applyTableAction,advanceTableClock,tableMatchView } from '../suits-pvp/tables-engine.mjs';

const base=Deno.env.get('SUPABASE_URL')!, service=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, anon=Deno.env.get('SUPABASE_ANON_KEY')!;
const origins=['https://playsuits.app','https://timsargent.github.io'];
const uuid=(v:unknown)=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
const rng=()=>crypto.getRandomValues(new Uint32Array(1))[0]/4294967296;
async function db(path:string,method='GET',body?:unknown,auth?:string){
 const response=await fetch(base+'/rest/v1/'+path,{method,headers:{apikey:auth?anon:service,Authorization:auth||'Bearer '+service,'Content-Type':'application/json',Prefer:'return=representation'},body:body===undefined?undefined:JSON.stringify(body),signal:AbortSignal.timeout(8000)});
 if(!response.ok)throw new Error('Table request failed; refresh and try again');
 return await response.json();
}
const getMatch=async(room:string)=>(await db('suits_table_matches?room=eq.'+room+'&limit=1'))[0];
const member=(m:any,uid:string)=>!!m?.state?.players?.some((p:any)=>p.id===uid);
const project=(m:any,uid:string)=>({id:m.id,room:m.room,serverNow:Date.now(),...tableMatchView(m.state,uid)});
async function cas(m:any,s:any){
 const rows=await db('suits_table_matches?id=eq.'+m.id+'&version=eq.'+m.version+'&status=eq.active','PATCH',{state:s,version:s.version,status:s.phase==='finished'?'finished':'active',updated_at:new Date(s.updatedAt).toISOString()});
 return rows[0]||null;
}
Deno.serve(async(req:Request)=>{
 const origin=req.headers.get('Origin')||'';
 const headers={'Content-Type':'application/json','Cache-Control':'no-store','Vary':'Origin','Access-Control-Allow-Origin':origins.includes(origin)?origin:origins[0],'Access-Control-Allow-Headers':'authorization,apikey,content-type,x-client-info','Access-Control-Allow-Methods':'POST, OPTIONS'};
 const reply=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers});
 if(origin&&!origins.includes(origin))return reply({error:'Origin denied'},403);
 if(req.method==='OPTIONS')return new Response(null,{headers});
 if(req.method!=='POST')return reply({error:'Method not allowed'},405);
 try{
  const auth=req.headers.get('Authorization');if(!auth)return reply({error:'Sign in first'},401);
  const ar=await fetch(base+'/auth/v1/user',{headers:{apikey:anon,Authorization:auth},signal:AbortSignal.timeout(8000)});
  if(!ar.ok)return reply({error:'Sign in again'},401);
  const u=await ar.json();if(!uuid(u.id)||u.is_anonymous||!u.email_confirmed_at)return reply({error:'Verified account required'},403);
  const uid=u.id;
  const own=await db('suits_accounts?user_id=eq.'+uid+'&select=screen_name');if(!own.length)return reply({error:'Reserve your screen name first'},403);
  const b=await req.json();if(!uuid(b?.room))return reply({error:'Invalid table'},400);
  const room=b.room;
  if(b.action==='start'){
   const lobby=await db('rpc/suits_table_lobby','POST',{b:{action:'view'}},auth);
   if(lobby.room?.id!==room||lobby.room.host!==uid)return reply({error:'Host only'},403);
   if(lobby.room.status==='locked'){
    const m=await getMatch(room);if(!member(m,uid))return reply({error:'Match unavailable'},409);
    return reply(project(m,uid));
   }
   const roster=lobby.seats.map((p:any)=>({id:p.player,faction:p.faction}));
   if(roster.length<2||!lobby.seats.every((p:any)=>p.active&&p.ready&&p.faction))return reply({error:'At least two active, ready seats required'},409);
   const s=startTableMatch(roster,{startingHp:lobby.room.starting_hp,now:Date.now(),rng,arsenal:true});
   const m=await db('rpc/suits_table_start','POST',{p_host:uid,p_room:room,p_roster:roster,p_hp:lobby.room.starting_hp,p_state:s});
   return reply(project(m,uid));
  }
  if(!['view','target','play','command'].includes(b.action))return reply({error:'Unsupported action'},400);
  let m=await getMatch(room);if(!member(m,uid))return reply({error:'Match unavailable'},404);
  // Refresh overdue state on any authenticated request. A concurrent write wins exactly once.
  for(let attempt=0;attempt<3;attempt++){
   const now=Math.max(Date.now(),m.state.updatedAt);
   const advanced=advanceTableClock(m.state,now,rng);
   if(advanced===m.state)break;
   const saved=await cas(m,advanced);m=saved||await getMatch(room);
   if(!member(m,uid))return reply({error:'Match unavailable'},404);
   if(saved)break;
  }
  if(b.action==='view')return reply(project(m,uid));
  // Match id protects a rematch against delayed actions from its predecessor.
  if(b.match!==m.id||b.version!==m.version)return reply({error:'Match updated; refresh and try again'},409);
  let next;
  try{next=applyTableAction(m.state,uid,{type:b.action,version:b.version,target:b.target,rank:b.rank,ability:b.ability},Math.max(Date.now(),m.state.updatedAt))}
  catch(e){return reply({error:e instanceof Error?e.message:'Invalid action'},409)}
  const saved=await cas(m,next);if(!saved)return reply({error:'Match updated; refresh and try again'},409);
  return reply(project(saved,uid));
 }catch(e){console.error('Tables request failed',e instanceof Error?e.message:'Unknown error');return reply({error:'Tables request failed; refresh and try again'},500)}
});
