const WAKING_EVENTS = ['pointerup', 'touchend', 'click', 'keydown'] as const;

let shared: AudioContext | null = null;

export function sharedAudioContext(): AudioContext {
  shared ??= new AudioContext({ latencyHint: 'interactive' });
  if (shared.state !== 'running' && shared.state !== 'closed') void shared.resume().catch(() => undefined);
  return shared;
}

export function closeSharedAudio(): void {
  const closing = shared;
  shared = null;
  if (closing && closing.state !== 'closed') void closing.close().catch(() => undefined);
}

export function wakeAudioOnTouch(): () => void {
  const wake = (): void => {
    sharedAudioContext();
  };
  for (const name of WAKING_EVENTS) window.addEventListener(name, wake, { capture: true, passive: true });
  return () => {
    for (const name of WAKING_EVENTS) window.removeEventListener(name, wake, { capture: true });
  };
}
