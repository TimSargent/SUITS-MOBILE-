import test from 'node:test';
import assert from 'node:assert/strict';
const users=['00000000-0000-4000-8000-000000000011','00000000-0000-4000-8000-000000000012'];
const room='00000000-0000-4000-8000-000000000013',match='00000000-0000-4000-8000-000000000014';
let status=[],factions=['Verd','Crystalline'],started=null,handler;
const profile=(accountXp,factionXp={},wins=0,sessions=0)=>({accountXp,factionXp,wins,sessions,legacyUnlocks:{},founderCpPlaytest:false});
globalThis.Deno={env:{get:()=> 'https://example.test'},serve:f=>handler=f};
const original=globalThis.fetch;
globalThis.fetch=async(url,opt={})=>{const path=new URL(url).pathname,b=opt.body?JSON.parse(opt.body):null,res=x=>Response.json(x);
 if(path==='/auth/v1/user')return res({id:users[0],email_confirmed_at:'now'});
 if(path.endsWith('/suits_accounts'))return res([{screen_name:'Test'}]);
 if(path.endsWith('/rpc/suits_table_lobby'))return res({room:{id:room,host:users[0],status:'open',starting_hp:15},seats:users.map((player,i)=>({player,faction:factions[i],ready:true,active:true}))});
 if(path.endsWith('/suits_deck_loadouts'))return res([{user_id:users[0],data:{active:'v',decks:[{id:'v',name:'Verd',faction:'Verd',abilities:['mutation','apex','boomerang']}]}}]);
 if(path.endsWith('/rpc/suits_progression_for'))return res(status[users.indexOf(b.p_user)]);
 if(path.endsWith('/rpc/suits_table_start')){started=b.p_state;return res({id:match,room,state:started});}
 throw Error('Unexpected request '+path);
};
await import('./index.ts');
const call=()=>handler(new Request('https://example.test/suits-tables',{method:'POST',headers:{Authorization:'Bearer test'},body:JSON.stringify({room,action:'start',deckLoadouts:false,universal:true,clientFlow:true})}));
test('locked Crystalline is rejected before match creation even with a legacy deckLoadouts flag',async()=>{
 status=[profile(1000),profile(10000,{},35,3)];started=null;
 const r=await call();assert.equal(r.status,403);assert.equal(started,null);
});
test('earned Crystalline can enter a table and server always filters equipped abilities by faction/account XP',async()=>{
 status=[profile(1000,{Verd:0}),profile(0,{},35,4)];started=null;
 const r=await call();assert.equal(r.status,200);assert.ok(started);
 const [v,c]=started.players;assert.equal(c.faction,'Crystalline');
 // The engine persists each player's selected abilities for command validation.
 assert.deepEqual(v.deckAbilities,['mutation','boomerang']);
 assert.ok(!v.deckAbilities.includes('apex'));assert.ok(c.deckAbilities.every(id=>['zombify','illegal-upgrade'].includes(id)));
});
test.after(()=>{globalThis.fetch=original;delete globalThis.Deno});
