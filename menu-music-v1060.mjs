const preferenceKey = 'suits.menu.music';

export function installMenuMusic({track, toggle, menu, doc, win, storage}) {
  let enabled = true;
  try { enabled = storage?.getItem(preferenceKey) !== 'off'; } catch {}
  let pending = false;
  let leaving = false;
  const onMenu = () => !menu.hidden && !menu.inert;
  const canPlay = () => enabled && onMenu() && !doc.hidden && !leaving;

  function sync() {
    if (!canPlay()) {
      if (!track.paused || pending) track.pause();
      // Hide the sound out of the menu; preserve position across tabs or mute.
      if (!onMenu() && track.currentTime !== 0) track.currentTime = 0;
      return;
    }
    if (!track.paused || pending) return;
    pending = true;
    let interrupted = false;
    track.play().catch(error => {
      interrupted = error.name === 'AbortError';
      // A browser that blocks autoplay will let the next real menu gesture retry.
    }).finally(() => {
      pending = false;
      if (!canPlay()) sync();
      else if (interrupted) sync();
    });
  }

  function setToggle() {
    toggle.setAttribute('aria-pressed', String(enabled));
    toggle.textContent = enabled ? 'On' : 'Off';
  }
  toggle.addEventListener('click', () => {
    enabled = !enabled;
    try { storage?.setItem(preferenceKey, enabled ? 'on' : 'off'); } catch {}
    setToggle();
    sync();
  });
  doc.addEventListener('click', event => {
    if (event.isTrusted && !event.target.closest?.('#menu-music-toggle, #new, #confirm-sign-out, a[href]')) sync();
  });
  doc.addEventListener('keydown', event => {
    if (event.isTrusted && !event.repeat && !event.target.closest?.('#menu-music-toggle, #new, #confirm-sign-out, a[href]')) sync();
  });
  doc.addEventListener('visibilitychange', sync);
  win.addEventListener('pagehide', () => { leaving = true; sync(); });
  win.addEventListener('pageshow', () => { leaving = false; sync(); });
  new win.MutationObserver(sync).observe(menu, {attributes:true, attributeFilter:['hidden','inert']});
  setToggle();
  sync();
  return sync;
}
