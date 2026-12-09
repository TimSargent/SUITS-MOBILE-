// The preview channel is independent of production. Future Lab releases update the manifest.
export async function checkLabUpdate({current,fetcher=globalThis.fetch,base,now=Date.now()}){
 const origin=new URL(base).origin,manifest=new URL('suits-lab-latest.json',base);
 manifest.searchParams.set('t',String(now));const opts={cache:'no-store',signal:typeof AbortSignal?.timeout==='function'?AbortSignal.timeout(6000):undefined};
 const r=await fetcher(manifest.href,opts);if(!r.ok)throw Error('Manifest unavailable');
 const data=await r.json();if(!Number.isSafeInteger(data.lab)||data.lab<1||data.lab>999||data.path!=='menu-lab-v110-'+String(data.lab).padStart(2,'0')+'.html')throw Error('Invalid preview release');
 if(data.lab<current)return {status:'older'};
 if(data.lab===current)return {status:'current'};
 const next=new URL(data.path,base);if(next.origin!==origin)throw Error('Invalid preview origin');next.searchParams.set('refresh',String(now));
 // Do not navigate until the target release really exists and is the advertised Lab.
 const page=await fetcher(next.href,{...opts,signal:typeof AbortSignal?.timeout==='function'?AbortSignal.timeout(6000):undefined});if(!page.ok||!(await page.text()).includes('MENU LAB / '+String(data.lab).padStart(2,'0')))throw Error('Release not published');
 return {status:'newer',url:next.href};
}
