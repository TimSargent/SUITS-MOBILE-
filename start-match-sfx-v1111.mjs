import {requestAmbientAudio} from './ambient-audio-v1111.mjs';
import {sharedAudioContext} from './shared-audio-v1111.mjs';

export function installStartMatchCue({track, storage, win=window, doc=document}) {
  requestAmbientAudio(win);
  let generation=0, source, bytes, buffer;
  const enabled=()=>{
    try { return storage?.getItem('suits.menu.soundEffects')!=='off'; } catch { return true; }
  };

  function warm() {
    return bytes ??= win.fetch(track.src).then(r=>{
      if (!r.ok) throw Error('Match cue unavailable');
      return r.arrayBuffer();
    }).catch(error=>{ bytes=null; throw error; });
  }

  function stop() {
    generation++;
    if (source) {
      try { source.stop(); } catch {}
      source=null;
    }
    track.pause();
  }

  function native() {
    requestAmbientAudio(win);
    track.currentTime=0;
    void track.play().catch(()=>{});
  }

  function play() {
    requestAmbientAudio(win);
    if (!enabled() || doc.hidden) return;
    stop();
    const token=generation;
    try {
      const context=sharedAudioContext(win);
      if (!context || context.state!=='running') { native(); return; }
      buffer ??= warm().then(data=>context.decodeAudioData(data.slice(0))).catch(error=>{
        buffer=null;
        throw error;
      });
      void buffer.then(clip=>{
        if (generation!==token || !enabled() || doc.hidden) return;
        if (context.state!=='running') { native(); return; }
        const node=context.createBufferSource();
        source=node;
        node.buffer=clip;
        node.connect(context.destination);
        node.onended=()=>{ if(source===node)source=null; node.disconnect(); };
        node.start();
      }).catch(()=>{ if (generation===token && enabled() && !doc.hidden) native(); });
    } catch { native(); }
  }

  if (enabled()) void warm().catch(()=>{});
  win.addEventListener('pagehide',stop);
  doc.addEventListener('visibilitychange',()=>{ if(doc.hidden)stop(); });
  win.addEventListener('storage',event=>{ if(event.key==='suits.menu.soundEffects' && !enabled())stop(); });
  return {play,stop};
}
