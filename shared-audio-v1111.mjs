import {requestAmbientAudio} from './ambient-audio-v1111.mjs';
const contexts=new WeakMap();

export function isAppleMobile(win) {
  const n=win.navigator;
  return /iP(?:hone|ad|od)/.test(n.userAgent||'') ||
    (n.platform==='MacIntel' && n.maxTouchPoints>1);
}

export function currentAudioContext(win) { return contexts.get(win) || null; }

export function sharedAudioContext(win=window) {
  requestAmbientAudio(win);
  const Context=win.AudioContext || win.webkitAudioContext;
  if (!Context) return null;
  const current=contexts.get(win);
  if (!current || current.state==='closed') contexts.set(win,new Context());
  return contexts.get(win);
}

export function retireAudioContext(win) {
  const current=contexts.get(win);
  contexts.delete(win);
  try { void current?.close()?.catch(()=>{}); } catch {}
}
