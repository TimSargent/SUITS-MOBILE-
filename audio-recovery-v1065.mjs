export function installAudioRecovery({button, recover, enabled, win=window, doc=document}) {
  let interacted=false, interrupted=false, resetTimer, finishTimer;

  function resume(force=false) {
    if (doc.hidden || !enabled()) return;
    interrupted=false;
    const session=win.navigator.audioSession;
    // A playback category already set in JS may be stale after an iOS interruption.
    if (session) {
      try {
        win.clearTimeout(resetTimer);
        if (session.type!=='playback') session.type='playback';
        else resetTimer=win.setTimeout(()=>{
          if (doc.hidden || !enabled()) return;
          try { session.type='ambient'; } catch { return; }
          resetTimer=win.setTimeout(()=>{
            try { session.type='playback'; } catch {}
            if (!doc.hidden && enabled()) recover(false);
          },0);
        },0);
      } catch {}
    }
    recover(force);
  }

  function background() { interrupted=true; }
  function foreground() { if (interrupted && interacted) resume(); }

  doc.addEventListener('visibilitychange',()=>{ if(doc.hidden) background(); else foreground(); });
  win.addEventListener('blur',background);
  win.addEventListener('focus',foreground);
  win.addEventListener('pagehide',background);
  win.addEventListener('pageshow',foreground);
  for (const event of ['click','keydown','touchend']) doc.addEventListener(event,e=>{
    if (!e.isTrusted) return;
    interacted=true;
    if (button?.contains(e.target)) return;
    if (interrupted || win.navigator.audioSession?.state==='interrupted') resume();
  },true);

  if (button) {
    function updateButton() { button.hidden=!enabled(); }
    doc.addEventListener('click',()=>{queueMicrotask(updateButton);});
    win.addEventListener('storage',updateButton);
    button.addEventListener('click',()=>{
      interacted=true;
      resume(true);
      button.textContent='Restoring…';
      win.clearTimeout(finishTimer);
      finishTimer=win.setTimeout(()=>{button.textContent='Restore audio';},750);
    });
    updateButton();
  }
}
