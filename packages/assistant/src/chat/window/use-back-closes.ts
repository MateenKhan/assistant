import { useEffect, useRef } from 'react';

const STATE_KEY = 'assistantWindowOpen';
const OWN_STEP_MS = 1000;

type Layer = { close: () => void };

const layers: Layer[] = [];

let owed = 0;
let leaving: ReturnType<typeof setTimeout> | undefined;
let ownStep: ReturnType<typeof setTimeout> | undefined;

function leave(layer: Layer | undefined): Layer | null {
  const at = layer ? layers.indexOf(layer) : -1;
  if (!layer || at < 0) return null;
  layers.splice(at, 1);
  return layer;
}

function ownStepDone(): void {
  clearTimeout(ownStep);
  ownStep = undefined;
}

function onPop(): void {
  if (ownStep === undefined) leave(layers[layers.length - 1])?.close();
  else ownStepDone();
}

function stepBack(): void {
  leaving = undefined;
  if (owed === 0) return;
  ownStep = setTimeout(ownStepDone, OWN_STEP_MS);
  window.history.go(-owed);
  owed = 0;
}

function enter(layer: Layer): void {
  window.removeEventListener('popstate', onPop);
  window.addEventListener('popstate', onPop);
  layers.push(layer);
  if (owed > 0) owed -= 1;
  else window.history.pushState({ ...(window.history.state as object | null), [STATE_KEY]: true }, '');
}

export function useBackCloses(on: boolean, onClose: (() => void) | undefined): void {
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    if (!on || !close.current || typeof window === 'undefined') return undefined;
    const layer: Layer = { close: () => close.current?.() };
    enter(layer);
    return () => {
      const state = window.history.state as Record<string, unknown> | null;
      if (!leave(layer) || !state?.[STATE_KEY]) return;
      owed += 1;
      leaving ??= setTimeout(stepBack, 0);
    };
  }, [on]);
}
