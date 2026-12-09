// Request a non-exclusive session before any media playback or AudioContext startup.
export function requestAmbientAudio(win=globalThis.window){
  try {
    const session=win?.navigator?.audioSession;
    if (!session) return false;
    if (session.type!=='ambient') session.type='ambient';
    return session.type==='ambient';
  } catch { return false; }
}
