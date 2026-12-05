const preferenceKey = 'suits.menu.soundEffects';

export function installMenuSound({effect, toggle, storage}) {
  let enabled = true;
  try { enabled = storage?.getItem(preferenceKey) !== 'off'; } catch {}

  function drawToggle() {
    toggle.setAttribute('aria-pressed', String(enabled));
    toggle.textContent = enabled ? 'On' : 'Off';
  }
  drawToggle();

  function stop() {
    effect.pause();
    effect.currentTime = 0;
  }

  toggle.addEventListener('click', () => {
    enabled = !enabled;
    try { storage?.setItem(preferenceKey, enabled ? 'on' : 'off'); } catch {}
    if (!enabled) stop();
    drawToggle();
  });

  return {
    play() {
      if (!enabled) return;
      // Play one click at a time, even if the player switches bars quickly.
      effect.currentTime = 0;
      void effect.play().catch(() => {});
    },
    stop
  };
}
