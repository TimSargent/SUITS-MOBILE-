import {requestAmbientAudio} from './ambient-audio-v1111.mjs';
import {currentAudioContext,retireAudioContext,isAppleMobile} from './shared-audio-v1111.mjs';

export function installAudioRecovery({recover, sample, detachMixer, enabled, win=window, doc=document}) {
  requestAmbientAudio(win);
  let interacted=false, pending=false, timer=0, retired=false, stalls=0, before=null, gestureUsed=false;
  const apple=isAppleMobile(win);
  const allowed=()=>interacted&&!doc.hidden&&enabled();
  const session=win.navigator.audioSession;
  function snapshot() {
    const context=currentAudioContext(win);
    return {context,clock:context?.currentTime??0,media:sample()};
  }
  function background() {
    pending=true; retired=false; gestureUsed=false; stalls=0; before=null;
    win.clearTimeout(timer); timer=0;
  }
  function probe() {
    timer=0;
    if (!pending||!allowed()) return;
    const now=snapshot();
    const checkContext=now.context && before.context===now.context;
    const brokenContext=checkContext &&
      (now.context.state!=='running' || now.clock-before.clock<.02);
    const sameTrack=now.media && before.media?.track===now.media.track;
    const progress=sameTrack && (Math.abs(now.media.time-before.media.time)>.02);
    const stuckTrack=sameTrack && !progress;
    if (!brokenContext && !stuckTrack) { pending=false; return; }
    stalls++;
    if (brokenContext && apple && !retired && stalls>=2) {
      // A running state is not proof the iOS graph is rendering. Unwire music
      // first, then discard the graph; future effects can use a fresh context.
      retired=true;
      stalls=0;
      detachMixer();
      retireAudioContext(win);
      recover({restart:true});
    } else if (stuckTrack && stalls<3) {
      recover({restart:true,reload:apple && !brokenContext && stalls>=2});
    }
    if (stalls<3) schedule();
    // After that, keep the next ordinary trusted interaction armed. Do not
    // continuously retry while a call, another app, or autoplay holds audio.
  }
  function schedule() {
    if (timer) return;
    before=snapshot();
    timer=win.setTimeout(probe,380);
  }
  function foreground() {
    if (!pending || !allowed()) return;
    requestAmbientAudio(win);
    recover();
    schedule();
  }

  doc.addEventListener('visibilitychange',()=>{ if(doc.hidden)background(); else foreground(); });
  doc.addEventListener('freeze',background);
  doc.addEventListener('resume',foreground);
  win.addEventListener('pagehide',background);
  win.addEventListener('pageshow',foreground);
  win.addEventListener('focus',foreground);
  session?.addEventListener?.('statechange',()=>{
    if (session.state==='interrupted') background();
    else foreground();
  });
  for (const event of ['touchend','pointerup','click','keydown']) doc.addEventListener(event,e=>{
    if (!e.isTrusted) return;
    interacted=true;
    if (!pending || !allowed()) return;
    // Promise-based calls made during visibilitychange don't carry a gesture.
    requestAmbientAudio(win);
    recover({restart:!gestureUsed && stalls>0});
    gestureUsed=true;
    schedule();
  },true);
}
