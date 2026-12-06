export function readPlaytestSettings(storage) {
  const get=k=>storage?.getItem(k);
  return {music:get('suits.menu.music')!=='off',sfx:get('suits.menu.soundEffects')!=='off',
    debrief:get('suits.debrief.mode')==='auto'?'auto':'manual'};
}

export function installPlaytestSettings({toggle,status,storage,owner,version,send,doc=document,win=window}) {
  const key=uid=>'suits.playtest.settings.v1.'+uid;
  const read=uid=>{try{return storage?.getItem(key(uid));}catch{return null;}};
  let generation=0,request=null,dirty=false;
  function paint(uid) {
    const on=!!uid&&read(uid)==='on';
    toggle.disabled=!uid;
    toggle.setAttribute('aria-pressed',String(on));
    toggle.textContent=on?'On':'Off';
  }
  function sync() {
    dirty=true;
    if(request)return request;
    const run=async()=>{
      while(dirty){
        dirty=false;
        const uid=owner(), stamp=generation, mode=uid&&read(uid);
        paint(uid);
        if(mode!=='on'&&mode!=='remove')continue;
        try{
          await send({action:'recordPlayerSettings',share:mode==='on',
            ...(mode==='on'?{...readPlaytestSettings(storage),build:version}:{})});
          if(uid!==owner()||stamp!==generation)continue;
          if(mode==='remove'&&read(uid)==='remove')storage.removeItem(key(uid));
          status.textContent=mode==='on'?'Settings shared.':'Shared settings removed.';
        }catch{
          if(uid===owner()&&stamp===generation)status.textContent=mode==='on'?
            'Not synced yet. Try again when you’re online.':'Removal pending. Reconnect to finish.';
        }
      }
    };
    request=Promise.resolve().then(run).finally(()=>{request=null;if(dirty)void sync();});
    return request;
  }
  function accountChanged(){
    generation++;
    status.textContent='';
    paint(owner());
    void sync();
  }
  toggle.addEventListener('click',()=>{
    const uid=owner();
    if(!uid)return;
    generation++;
    try{storage.setItem(key(uid),read(uid)==='on'?'remove':'on');}
    catch{status.textContent='Settings sharing needs browser storage.';return;}
    paint(uid);
    status.textContent=read(uid)==='on'?'Sharing settings…':'Removing shared settings…';
    void sync();
  });
  for(const [id,event] of [['menu-music-toggle','click'],['menu-sfx-toggle','click'],['debrief-mode','change']])
    doc.getElementById(id)?.addEventListener(event,()=>win.setTimeout(()=>void sync(),0));
  win.addEventListener('online',()=>void sync());
  win.addEventListener('pageshow',()=>void sync());
  win.addEventListener('storage',event=>{
    const uid=owner();
    if(!uid)return;
    if(event.key===key(uid)||['suits.menu.music','suits.menu.soundEffects','suits.debrief.mode'].includes(event.key))void sync();
  });
  paint(owner());
  return {accountChanged};
}
