import {requestAmbientAudio} from './ambient-audio-v1111.mjs';
import {sharedAudioContext,isAppleMobile} from './shared-audio-v1111.mjs';
const key = 'suits.menu.music';
export const matchTracks = Object.freeze([
  'shadow-loadout', 'threshold-of-the-dead', 'shadow-before-the-dawn', 'before-the-clash'
]);

export function trackForMatch(id) {
  // Match IDs have random entropy. Hashing gives a stable choice for a resumed battle.
  let hash = 2166136261;
  for (const char of String(id)) hash = Math.imul(hash ^ char.codePointAt(0), 16777619);
  hash ^= hash >>> 16;
  return './assets/match-' + matchTracks[(hash >>> 0) % matchTracks.length] + '-v1062.mp3';
}

const silence = 'data:audio/wav;base64,UklGRhQBAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YfAAAACAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgIA=';

export function installSoundtrack({battle, menuTrack, menu, toggle, storage, doc = document, win = window}) {
  requestAmbientAudio(win);
  let matchId = null, lastTarget = null, gone = false, context, wired = false, wiring = false;
  let unlocked = false, priming = false;
  const Context = win.AudioContext || win.webkitAudioContext;
  let mixAllowed = Context && (!isAppleMobile(win) || win.navigator.audioSession);
  const channel = track => track && ({track, goal:0, gain:null, source:null, timer:0, frame:0});
  const main = channel(menuTrack), fight = channel(battle), channels = [main, fight].filter(Boolean);
  let enabled = true;
  try { enabled = storage?.getItem(key) !== 'off'; } catch {}

  function clear(ch) {
    win.clearTimeout(ch.timer);
    win.cancelAnimationFrame(ch.frame);
    ch.timer = ch.frame = 0;
  }

  function play(ch) {
    requestAmbientAudio(win);
    if (ch.track.paused) void ch.track.play().catch(() => {});
  }

  function ramp(ch, goal, fade) {
    clear(ch);
    const previous = ch.goal;
    ch.goal = goal;
    const el = ch.track;
    if (ch.gain) {
      const p = ch.gain.gain, now = context.currentTime;
      if (p.cancelAndHoldAtTime) p.cancelAndHoldAtTime(now);
      else { const value = p.value; p.cancelScheduledValues(now); p.setValueAtTime(value,now); }
      if (!fade || context.state !== 'running') p.setValueAtTime(goal,now);
      else p.linearRampToValueAtTime(goal,now+fade/1000);
    } else if (!ch.gain) {
      // Standard HTML volume supports the fade when Web Audio is not available.
      const start = goal && el.paused ? 0 : el.volume;
      el.volume = fade ? start : (goal || 1);
      if (fade && el.volume === start) {
        if (start !== goal) {
          const time = win.performance.now();
          function step(now) {
            const fraction = Math.min(1,(now-time)/fade);
            el.volume = Math.max(0, Math.min(1,start+(goal-start)*fraction));
            if (fraction < 1) ch.frame = win.requestAnimationFrame(step);
          }
          ch.frame = win.requestAnimationFrame(step);
        }
      }
    }
    if (goal) {
      el.muted = false;
      play(ch);
    } else if (fade && previous && !el.paused) {
      ch.timer = win.setTimeout(() => { if (!ch.goal) el.pause(); },fade+30);
    } else {
      el.pause();
    }
  }

  function sync() {
    const target = enabled && !doc.hidden && !gone ?
      (matchId ? fight : main && !menu.hidden && !menu.inert ? main : null) : null;
    if (target === lastTarget) {
      if (target?.track.paused) play(target);
      return;
    }
    const fade = (doc.hidden || gone || !enabled) ? 0 : 440;
    lastTarget = target;
    for (const ch of channels) {
      if (ch.goal || ch === target) ramp(ch,ch === target ? 1 : 0,fade);
    }
  }

  function initializeMix() {
    requestAmbientAudio(win);
    if (!mixAllowed) return;
    if (wiring) {
      if (context?.state!=='running') { try { void context?.resume().catch(()=>{}); } catch {} }
      return;
    }
    try {
      requestAmbientAudio(win);
      context ??= sharedAudioContext(win);
      if (wired && context.state === 'running') return;
      wiring = true;
      const attempt=context;
      const resumed = context.state === 'running' ? Promise.resolve() : context.resume();
      void resumed.then(() => {
        if (!mixAllowed || context!==attempt) return;
        if (wired) {
          // Apply the intended gains again after the system releases the audio context.
          for (const ch of channels) if (ch.gain) {
            const now=context.currentTime;
            ch.gain.gain.cancelScheduledValues(now);
            ch.gain.gain.setValueAtTime(ch.goal,now);
          }
          sync();
          return;
        }
        for (const ch of channels) {
          clear(ch);
          const source = ch.source = context.createMediaElementSource(ch.track);
          ch.gain = context.createGain();
          ch.gain.gain.value = ch.goal;
          ch.track.volume = 1;
          source.connect(ch.gain).connect(context.destination);
          if (!ch.goal && !(ch === fight && priming)) ch.track.pause();
        }
        wired = true;
      }).catch(() => {}).finally(() => { wiring = false; });
    } catch { wiring = false; }
  }

  function sample() {
    const track=lastTarget?.track;
    return track&&lastTarget.goal ? {track,time:track.currentTime} : null;
  }

  function restorePosition(track,time) {
    if (!time) return;
    function seek() {
      try { track.currentTime=time; } catch {}
    }
    if (track.readyState) seek();
    else track.addEventListener('loadedmetadata',seek,{once:true});
  }

  function detachMixer() {
    mixAllowed=false;
    for (const ch of channels) {
      if (!ch.source) continue;
      clear(ch);
      const old=ch.track, time=old.currentTime;
      old.pause();
      try { ch.source.disconnect(); ch.gain?.disconnect(); } catch {}
      // Media elements cannot be disconnected back to direct playback. Keep
      // the same URL, ID, and playhead on a fresh, unconnected native element.
      const track=old.cloneNode(false);
      track.muted=false;
      track.volume=1;
      ch.track=track;
      ch.source=ch.gain=null;
      old.replaceWith(track);
      old.removeAttribute('src');
      old.load();
      restorePosition(track,time);
    }
    context=null;
    wired=wiring=false;
  }

  function recover({restart=false,reload=false}={}) {
    requestAmbientAudio(win);
    initializeMix();
    const ch=lastTarget;
    if (restart && ch?.goal && !doc.hidden && !gone) {
      const track=ch.track,time=track.currentTime;
      track.pause();
      if (reload) { track.load(); restorePosition(track,time); }
      ramp(ch,1,0);
    } else sync();
  }

  function prime() {
    requestAmbientAudio(win);
    if (!enabled || unlocked || priming || matchId) return;
    priming = true;
    const track=fight.track;
    track.src = silence;
    track.muted = true;
    void track.play().then(() => {
      unlocked = true;
      if (!matchId) track.pause();
    }).catch(() => {}).finally(() => { priming = false; });
  }

  function begin(id) {
    if (matchId === id) { sync(); return; }
    matchId = id;
    fight.track.loop = true;
    fight.track.src = trackForMatch(id);
    fight.track.muted = false;
    if (lastTarget === fight) {
      // A rematch is a new song; do not wait for the previous loop to end.
      lastTarget = null;
    }
    sync();
  }

  function end() {
    matchId = null;
    sync();
  }

  function drawToggle() {
    if (!toggle) return;
    toggle.setAttribute('aria-pressed',String(enabled));
    toggle.textContent = enabled ? 'On' : 'Off';
  }

  function gesture(event) {
    if (!event.isTrusted || !enabled ||
        event.target.closest?.('#menu-music-toggle, #confirm-sign-out, a[href]')) return;
    initializeMix();
    if (!matchId && !main) prime();
    // Solo Start Match will target the match only after the button handler runs.
    if (!event.target.closest?.('#new')) sync();
  }

  for (const event of ['click','keydown','touchend']) doc.addEventListener(event,gesture,true);
  toggle?.addEventListener('click',() => {
    enabled = !enabled;
    try { storage?.setItem(key,enabled ? 'on' : 'off'); } catch {}
    if (enabled) initializeMix();
    drawToggle();
    sync();
  });
  win.addEventListener('storage',event => {
    if (event.key !== key) return;
    enabled = event.newValue !== 'off';
    drawToggle();
    sync();
  });
  doc.addEventListener('visibilitychange',sync);
  win.addEventListener('pagehide',() => { gone = true; sync(); });
  win.addEventListener('pageshow',() => { gone = false; sync(); });
  if (menu) new win.MutationObserver(sync).observe(menu,{attributes:true,attributeFilter:['hidden','inert']});
  drawToggle();
  sync();
  return {begin,end,sync,prime,recover,sample,detachMixer};
}
