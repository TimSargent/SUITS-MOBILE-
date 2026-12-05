import {ALIEN, DRONE, DEMON} from './engine-v1051.mjs';

export const deploymentCues = Object.freeze({
  [DRONE]: './assets/drone-deploy-v1063.mp3',
  [DEMON]: './assets/demon-deploy-v1063.mp3'
});

export function deploymentCue(faction, rank) {
  return faction === ALIEN ? deploymentCues[rank] ?? null : null;
}

export function installCardEffects({doc=document, win=window, storage}) {
  const key='suits.menu.soundEffects';
  const Context=win.AudioContext || win.webkitAudioContext;
  const clips=new Map(), playing=new Set();
  let context, active=false, revision=0;
  const enabled=()=>{
    try { return storage?.getItem(key)!=='off'; } catch { return true; }
  };

  function unlock() {
    if (!enabled() || doc.hidden || !Context) return;
    try {
      if (win.navigator.audioSession && win.navigator.audioSession.type!=='playback') {
        try { win.navigator.audioSession.type='playback'; } catch {}
      }
      context ??= new Context();
      if (context.state!=='running') void context.resume().catch(()=>{});
    } catch {}
  }

  function load(url) {
    if (!clips.has(url)) clips.set(url,win.fetch(url).then(r=>{
      if (!r.ok) throw Error('Card sound unavailable');
      return r.arrayBuffer();
    }).then(bytes=>context.decodeAudioData(bytes)).catch(error=>{
      clips.delete(url);
      throw error;
    }));
    return clips.get(url);
  }

  function stop() {
    revision++;
    for (const node of playing) { try { node.stop(); } catch {} }
    playing.clear();
  }

  function end() {
    active=false;
    stop();
  }

  function begin(containsAlien) {
    end();
    active=containsAlien;
    if (!active || !enabled()) return;
    unlock();
    if (context) for (const url of Object.values(deploymentCues)) void load(url).catch(()=>{});
  }

  function deployed(faction,rank) {
    const url=deploymentCue(faction,rank);
    if (!url || !active || !enabled() || doc.hidden || !context) return;
    const run=revision;
    void load(url).then(buffer=>{
      if (run!==revision || !active || !enabled() || doc.hidden || context.state!=='running') return;
      const source=context.createBufferSource();
      playing.add(source);
      source.buffer=buffer;
      source.connect(context.destination);
      source.onended=()=>{playing.delete(source);source.disconnect()};
      source.start();
    }).catch(()=>{});
  }

  for (const event of ['click','keydown','touchend']) doc.addEventListener(event,e=>{
    if (e.isTrusted && (active || e.target.closest?.('#new, #game [data-action="new"]'))) unlock();
  },true);
  doc.addEventListener('visibilitychange',()=>{ if (doc.hidden) stop(); else if (active) unlock(); });
  win.addEventListener('pagehide',stop);
  win.addEventListener('storage',e=>{ if (e.key===key && !enabled()) stop(); });
  return {begin,deployed,end};
}
