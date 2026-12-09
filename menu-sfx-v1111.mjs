import {requestAmbientAudio} from './ambient-audio-v1111.mjs';
import {sharedAudioContext} from './shared-audio-v1111.mjs';
export const menuClickCue = './assets/menu-toggle-v1060.mp3';
const preferenceKey = 'suits.menu.soundEffects';

export function installMenuSound({effect, toggle, storage}) {
  requestAmbientAudio(window);
  let fallbackEnabled=true;
  const enabled = () => {
    try { const value=storage?.getItem(preferenceKey); if (value!==undefined) return value!=='off'; } catch {}
    return fallbackEnabled;
  };
  let context, source, bufferPromise, blobPromise, revision = 0;
  const Context = window.AudioContext || window.webkitAudioContext;
  // Older iPhones without Audio Session support can mute Web Audio in silent mode.
  const webAudio = Context && (!/iP(?:ad|hone|od)/.test(navigator.userAgent) || navigator.audioSession);

  function drawToggle() {
    if (!toggle) return;
    toggle.setAttribute('aria-pressed', String(enabled()));
    toggle.textContent = enabled() ? 'On' : 'Off';
  }
  drawToggle();

  function stop() {
    revision++;
    if (source) {
      try { source.stop(); } catch {}
      source = null;
    }
    if (!effect.paused) effect.pause();
    if (effect.currentTime !== 0) effect.currentTime = 0;
  }
  function loadBytes() {
    return blobPromise ??= fetch(effect.src).then(r => {
      if (!r.ok) throw Error('Menu sound unavailable');
      return r.arrayBuffer();
    }).catch(error => { blobPromise = null; throw error; });
  }
  if (webAudio && enabled()) void loadBytes().catch(() => {});

  toggle?.addEventListener('click', () => {
    fallbackEnabled=!enabled();
    try { storage?.setItem(preferenceKey, fallbackEnabled ? 'on' : 'off'); } catch {}
    if (!enabled()) stop();
    drawToggle();
  });

  window.addEventListener('storage', e => {
    if (e.key!==preferenceKey && e.key!==null) return;
    if (!enabled()) stop();
    drawToggle();
  });
  window.addEventListener('pagehide',stop);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});

  function playNative() {
    requestAmbientAudio(window);
    effect.currentTime = 0;
    void effect.play().catch(() => {});
  }

  return {
    play() {
      if (!enabled() || document.hidden) return false;
      stop();
      if (!webAudio) { playNative(); return true; }
      const current = revision;
      try {
        requestAmbientAudio(window);
        context = sharedAudioContext(window);
        if (context.state !== 'running') {
          void context.resume().catch(() => {});
          // Keep the native attempt inside the tap that triggered this sound.
          playNative();
          return true;
        }
        const resumed = Promise.resolve();
        bufferPromise ??= loadBytes().then(bytes => context.decodeAudioData(bytes.slice(0))).catch(error => {
          bufferPromise = null;
          throw error;
        });
        void Promise.all([resumed,bufferPromise]).then(([, buffer]) => {
          if (current !== revision || document.hidden || !enabled()) return;
          const node = context.createBufferSource();
          source = node;
          node.buffer = buffer;
          node.connect(context.destination);
          node.onended = () => { if (source === node) source = null; node.disconnect(); };
          node.start();
        }).catch(() => { if (current === revision && !document.hidden && enabled()) playNative(); });
      } catch { playNative(); }
      return true;
    },
    preview() {
      if (!enabled() || document.hidden) return false;
      stop();
      playNative();
    },
    stop
  };
}
