// No credentials needed. Read-only live edge test; never starts a match or changes XP.
const url='https://amvuwsogyepmcmankdfh.supabase.co/functions/v1/suits-pvp/health';
const r=await fetch(url,{signal:AbortSignal.timeout(15000),headers:{Accept:'application/json'}});
const body=await r.json();
if(r.status!==200||body.ok!==true||body.revision!=='2026-12-09.1')throw Error('Production multiplayer readiness failed: HTTP '+r.status);
console.log('Production multiplayer edge and database read permissions passed.');
const unauthorized=await fetch(url.replace(/\/health$/,''),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'lobby'}),signal:AbortSignal.timeout(15000)});
if(unauthorized.status!==401)throw Error('Unauthenticated access test failed: HTTP '+unauthorized.status);
console.log('Unauthenticated lobby rejected.');
