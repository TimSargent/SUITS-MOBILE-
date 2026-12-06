export function readPlaytestSettings(storage) {
  if(!storage)return null;
  try{
    const get=k=>storage.getItem(k);
    return {music:get('suits.menu.music')!=='off',sfx:get('suits.menu.soundEffects')!=='off',
      debrief:get('suits.debrief.mode')==='auto'?'auto':'manual'};
  }catch{return null;}
}

// Only these three gameplay preferences and the app version are reported.
export function installPlaytestSettings({storage,owner,version,send,doc=document,win=window}) {
  let generation=0,request=null,dirty=false,lastSent='';
  function sync() {
    dirty=true;
    if(request)return request;
    const run=async()=>{
      while(dirty){
        dirty=false;
        const uid=owner(),stamp=generation,settings=readPlaytestSettings(storage);
        if(!uid||!settings)continue;
        const signature=JSON.stringify(settings);
        if(lastSent===signature)continue;
        try{
          await send({action:'recordPlayerSettings',share:true,...settings,build:version});
          if(uid===owner()&&stamp===generation)lastSent=signature;
        }catch{/* Retry at the next setting change, sign-in, or reconnect. */}
      }
    };
    request=Promise.resolve().then(run).finally(()=>{request=null;if(dirty)void sync();});
    return request;
  }
  function accountChanged(){generation++;lastSent='';void sync();}
  for(const [id,event] of [['menu-music-toggle','click'],['menu-sfx-toggle','click'],['debrief-mode','change']])
    doc.getElementById(id)?.addEventListener(event,()=>win.setTimeout(()=>void sync(),0));
  win.addEventListener('online',()=>void sync());
  win.addEventListener('pageshow',event=>{if(event.persisted)accountChanged();});
  win.addEventListener('storage',event=>{
    if(['suits.menu.music','suits.menu.soundEffects','suits.debrief.mode'].includes(event.key))void sync();
  });
  return {accountChanged};
}
