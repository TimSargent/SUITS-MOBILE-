const preferenceKey = 'suits.menu.soundEffects';

export function installMenuSound({effect, toggle, storage}) {
  let enabled = true;
  try { enabled = storage?.getItem(preferenceKey) !== 'off'; } catch {}
  let context, source, bufferPromise, blobPromise, revision = 0;
  const Context = window.AudioContext || window.webkitAudioContext;
  // Older iPhones without Audio Session support can mute Web Audio in silent mode.
  const webAudio = Context && (!/iP(?:ad|hone|od)/.test(navigator.userAgent) || navigator.audioSession);

  function drawToggle() {
    toggle.setAttribute('aria-pressed', String(enabled));
    toggle.textContent = enabled ? 'On' : 'Off';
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
  if (webAudio && enabled) void loadBytes().catch(() => {});

  toggle.addEventListener('click', () => {
    enabled = !enabled;
    try { storage?.setItem(preferenceKey, enabled ? 'on' : 'off'); } catch {}
    if (!enabled) stop();
    drawToggle();
  });

  function playNative() {
    effect.currentTime = 0;
    void effect.play().catch(() => {});
  }

  return {
    play() {
      if (!enabled) return;
      stop();
      if (!webAudio) { playNative(); return; }
      const current = revision;
      try {
        if (navigator.audioSession && navigator.audioSession.type !== 'playback') {
          try { navigator.audioSession.type = 'playback'; } catch {}
        }
        context ??= new Context();
        const resumed = context.state === 'running' ? Promise.resolve() : context.resume();
        bufferPromise ??= loadBytes().then(bytes => context.decodeAudioData(bytes.slice(0))).catch(error => {
          bufferPromise = null;
          throw error;
        });
        void Promise.all([resumed,bufferPromise]).then(([, buffer]) => {
          if (current !== revision || document.hidden) return;
          source = context.createBufferSource();
          source.buffer = buffer;
          source.connect(context.destination);
          source.start();
        }).catch(() => { if (current === revision && !document.hidden) playNative(); });
      } catch { playNative(); }
    },
    stop
  };
}
