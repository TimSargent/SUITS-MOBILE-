import {requestAmbientAudio} from './ambient-audio-v1111.mjs';
import {sharedAudioContext} from './shared-audio-v1111.mjs';
const soundPreference = 'suits.menu.soundEffects';

export function createLobbyAlerts(ring) {
  const seen = new Set();
  let queued = new Set();

  function flush() {
    if (queued.size && ring()) queued.clear();
  }

  return {
    update(incoming) {
      const current = new Set(incoming);
      queued = new Set([...queued].filter(id => current.has(id)));
      for (const id of current) {
        if (!seen.has(id)) {
          seen.add(id);
          queued.add(id);
        }
      }
      flush();
    },
    flush,
    clear() { queued.clear(); }
  };
}

export function installLobbyAlertSound({src, storage, doc = document, win = window}) {
  requestAmbientAudio(win);
  const Context = win.AudioContext || win.webkitAudioContext;
  const enabled = () => {
    try { return storage?.getItem(soundPreference) !== 'off'; } catch { return true; }
  };
  let context, buffer, loading, native, source, nativeReady = false, nativeUnlocking = false, generation = 0;

  function ring() {
    requestAmbientAudio(win);
    if (!enabled()) return true;
    if (doc.hidden) return false;
    if (nativeReady) {
      native.currentTime = 0;
      void native.play().catch(() => {});
      return true;
    }
    if (context?.state !== 'running' || !buffer) return false;
    if (source) {
      try { source.stop(); } catch {}
    }
    source = context.createBufferSource();
    source.buffer = buffer;
    source.connect(context.destination);
    source.start();
    return true;
  }

  const alerts = createLobbyAlerts(ring);

  function prime(event) {
    requestAmbientAudio(win);
    if (!event.isTrusted || !enabled() || doc.hidden) return;
    const ticket = generation;
    if (!Context) {
      // Treat the first browser-permitted play as the unlock for this element.
      if (!nativeReady && !nativeUnlocking) {
        nativeUnlocking = true;
        native ??= new win.Audio(src);
        native.muted = true;
        void native.play().then(() => {
          native.pause();
          native.currentTime = 0;
          native.muted = false;
          nativeReady = true;
          if (ticket === generation) alerts.flush();
        }).catch(() => {}).finally(() => { nativeUnlocking = false; });
      }
      return;
    }
    try {
      requestAmbientAudio(win);
      context = sharedAudioContext(win);
      // Resume synchronously inside the gesture for Safari.
      const resumed = context.state === 'running' ? Promise.resolve() : context.resume();
      loading ??= win.fetch(src).then(r => {
        if (!r.ok) throw Error('Alert sound unavailable');
        return r.arrayBuffer();
      }).then(data => context.decodeAudioData(data)).then(decoded => { buffer = decoded; })
      .catch(error => { loading = null; throw error; });
      void Promise.all([resumed, loading]).then(() => {
        if (ticket === generation) alerts.flush();
      }).catch(() => {});
    } catch {}
  }

  for (const event of ['touchend','pointerup','click','keydown']) doc.addEventListener(event,prime,{capture:true,passive:true});
  function stop() {
    generation++;
    alerts.clear();
    if (source) {
      try { source.stop(); } catch {}
      source = null;
    }
    native?.pause();
  }
  win.addEventListener('pagehide',stop);
  doc.addEventListener('visibilitychange',() => {
    if (doc.hidden) {
      if (source) {
        try { source.stop(); } catch {}
        source = null;
      }
      native?.pause();
    }
  });
  return {...alerts, stop, ring};
}
