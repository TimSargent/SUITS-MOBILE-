import {installMenuSound, menuClickCue} from './menu-sfx-v1078.mjs';

const controlSelector='button, input[type="button"], input[type="submit"], input[type="reset"], summary, [role="button"], a.menu-action, a.back, a.action, a#main-menu-link';
const ownSound='.card, .swap-action, [data-own-sfx]';
export function buttonForClick(event) {
  if (!event.isTrusted || event.button!==0) return null;
  const button=event.composedPath().find(node=>typeof node?.matches==='function'&&node.matches(controlSelector));
  if (!button || button.matches(':disabled,[aria-disabled="true"],'+ownSound) || button.closest('[inert]')) return null;
  return button;
}

export function installButtonClicks({doc=document, win=window, storage, sound}={}) {
  if (!sound) {
    try { storage ??= win.localStorage; } catch {}
    const effect=new win.Audio(menuClickCue);
    effect.preload='auto';
    sound=installMenuSound({effect,storage});
  }
  const accepted=new WeakMap();
  doc.addEventListener('click',event=>{
    const control=buttonForClick(event);
    if (control) accepted.set(event,control);
  },true);
  doc.addEventListener('click',event=>{
    const control=accepted.get(event);
    if (!control || !sound.play()) return;
    // Let the click's attack play before an ordinary same-site button link unloads the page.
    if (!control.matches('a[href]') || event.defaultPrevented ||
        event.metaKey || event.ctrlKey || event.shiftKey || event.altKey ||
        control.hasAttribute('download') || (control.target && control.target!=='_self')) return;
    const url = new URL(control.href,win.location.href);
    if (url.origin!==win.location.origin ||
        (url.pathname===win.location.pathname && url.search===win.location.search && url.hash)) return;
    event.preventDefault();
    win.setTimeout(()=>win.location.assign(url.href),150);
  });
}
