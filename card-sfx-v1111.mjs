import {requestAmbientAudio} from './ambient-audio-v1111.mjs';
import {sharedAudioContext,currentAudioContext,isAppleMobile} from './shared-audio-v1111.mjs';
import {ALIEN, DRONE, DEMON} from './engine-v1051.mjs';

export const deploymentCues = Object.freeze({
  [DRONE]: './assets/drone-deploy-v1063.mp3',
  [DEMON]: './assets/demon-deploy-v1063.mp3'
});

export const standardDeploymentCue = './assets/card-deploy-v1078.mp3';
export const shuffleCue = './assets/card-shuffle-v1068.mp3';
export const playCue = './assets/card-play-v1074.mp3';
export const debriefCue = './assets/engagement-debrief-v1073.mp3';

export function deploymentCue(faction, rank) {
  return faction === ALIEN ? deploymentCues[rank] ?? null : standardDeploymentCue;
}

// Server-confirmed new placements only, never history or a repeated poll.
// Infiltration changes an existing slot too, but adds just one new card.
export function addedPlacements(previous, current) {
  if (previous?.phase!=='play' || previous.round!==current.round) return [];
  return current.players.flatMap((p,i) =>
    p.played.slice(previous.players[i].played.length).map(rank=>[p.faction,rank]));
}

export function installCardEffects({doc=document, win=window, storage}) {
  requestAmbientAudio(win);
  const key='suits.menu.soundEffects';
  const Context=win.AudioContext || win.webkitAudioContext;
  const clips=new Map(), playing=new Map();
  let context, active=false, revision=0, fallback, primed=false, priming=false;
  const silence='data:audio/wav;base64,UklGRhQBAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YfAAAACAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgIA=';
  const enabled=()=>{
    try { return storage?.getItem(key)!=='off'; } catch { return true; }
  };

  function primeFallback() {
    requestAmbientAudio(win);
    if (!win.Audio || primed || priming || doc.hidden || !enabled()) return;
    priming=true;
    fallback ??= new win.Audio();
    fallback.src=silence;
    fallback.muted=true;
    void fallback.play().then(()=>{
      primed=true;
      fallback.pause();
      fallback.muted=false;
    }).catch(()=>{}).finally(()=>{ priming=false; });
  }

  function nativeCue(url) {
    requestAmbientAudio(win);
    if (!primed || doc.hidden || !enabled()) return;
    if (fallback.getAttribute('src')!==url) fallback.src=url;
    else fallback.currentTime=0;
    void fallback.play().catch(()=>{});
  }

  function unlock() {
    requestAmbientAudio(win);
    if (!enabled() || doc.hidden || !Context) return;
    try {
      requestAmbientAudio(win);
      context = sharedAudioContext(win);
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
    for (const node of playing.keys()) { try { node.stop(); } catch {} }
    playing.clear();
    fallback?.pause();
  }

  function end() {
    active=false;
    stop();
  }

  let lastRound=0,lastDebrief=0,debriefRevision=0;
  function begin(localFaction, opponentFaction, {hasDebrief=false}={}) {
    end();
    lastRound=lastDebrief=0;
    active=true;
    if (!enabled()) return;
    unlock();
    if (context) {
      const urls=new Set(hasDebrief?[debriefCue]:[]);
      if (localFaction!==ALIEN) urls.add(shuffleCue);
      if (localFaction!==ALIEN || opponentFaction!==ALIEN) { urls.add(playCue); urls.add(standardDeploymentCue); }
      if (localFaction===ALIEN || opponentFaction===ALIEN) {
        for (const url of Object.values(deploymentCues)) urls.add(url);
      }
      for (const url of urls) void load(url).catch(()=>{});
    }
  }

  function round(faction,number,{quiet=false}={}) {
    if (!active || number<=lastRound) return;
    lastRound=number;
    if (!quiet && faction!==ALIEN) cue(shuffleCue);
  }

  function selected(faction) {
    if (faction!==ALIEN) cue(playCue);
  }

  function deployed(faction,rank) { cue(deploymentCue(faction,rank)); }

  function debrief(round) {
    if (!active || round<=lastDebrief) return;
    lastDebrief=round;
    const token=++debriefRevision;
    cue(debriefCue,()=>token===debriefRevision);
  }

  function dismissDebrief() {
    debriefRevision++;
    for (const [source,url] of playing) {
      if (url===debriefCue) { try { source.stop(); } catch {} }
    }
    if (fallback?.getAttribute('src')===debriefCue) fallback.pause();
  }

  function cue(url, current=()=>true) {
    if (!url || !current() || !active || !enabled() || doc.hidden) return;
    if (!context || context!==currentAudioContext(win) || context.state!=='running') { nativeCue(url); return; }
    const run=revision;
    void load(url).then(buffer=>{
      if (run!==revision || !current() || !active || !enabled() || doc.hidden) return;
      if (context.state!=='running') { nativeCue(url); return; }
      const source=context.createBufferSource();
      playing.set(source,url);
      source.buffer=buffer;
      source.connect(context.destination);
      source.onended=()=>{playing.delete(source);source.disconnect()};
      const started=context.currentTime;
      const graph=context;
      source.start();
      if (url===debriefCue && isAppleMobile(win) && primed) {
        // iOS may report “running” even when the output clock is stalled.
        // Reuse the element primed by the player's tap if this cue can't run.
        win.setTimeout(()=>{
          if (run!==revision || !current() || !playing.has(source) || doc.hidden || !enabled())return;
          if(graph===currentAudioContext(win)&&graph.state==='running'&&graph.currentTime-started>=.025)return;
          try { source.stop(); } catch {}
          nativeCue(url);
        },140);
      }
    }).catch(()=>{ if (run===revision && current() && active) nativeCue(url); });
  }

  for (const event of ['click','keydown','touchend']) doc.addEventListener(event,e=>{
    if (e.isTrusted && (active || e.target.closest?.('#new, #begin, #battle button, #lobby button, #game [data-action="new"]'))) {
      unlock();
      if (isAppleMobile(win) || !context || context.state!=='running') primeFallback();
    }
  },true);
  doc.addEventListener('visibilitychange',()=>{ if (doc.hidden) stop(); else if (active) unlock(); });
  win.addEventListener('pagehide',stop);
  win.addEventListener('storage',e=>{ if (e.key===key && !enabled()) stop(); });
  return {begin,round,selected,deployed,debrief,dismissDebrief,end};
}
