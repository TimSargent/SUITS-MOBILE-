const contexts=new WeakMap();

export function sharedAudioContext(win=window) {
  const Context=win.AudioContext || win.webkitAudioContext;
  if (!Context) return null;
  if (!contexts.has(win)) contexts.set(win,new Context());
  return contexts.get(win);
}
