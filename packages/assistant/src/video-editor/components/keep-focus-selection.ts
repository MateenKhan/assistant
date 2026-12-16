import type { FocusEvent } from 'react';
import { afterFrames } from './frame-loop';

const USER_MOVES = ['beforeinput', 'keydown', 'pointerdown'] as const;
const USER_EDITS = ['input', 'keyup'] as const;

function wholeSelected(input: HTMLInputElement): boolean {
  return input.value.length > 0 && input.selectionStart === 0 && input.selectionEnd === input.value.length;
}

type CaretOnTap = { pressed: () => void; released: (event: PointerEvent) => void };

function caretOnTap(input: HTMLInputElement): CaretOnTap {
  let pressedWhileFocused = false;
  const pressed = (): void => {
    pressedWhileFocused = true;
  };
  const released = (event: PointerEvent): void => {
    const tapOnFocusedField = pressedWhileFocused;
    pressedWhileFocused = false;
    if (!tapOnFocusedField || event.pointerType === 'mouse' || !wholeSelected(input)) return;
    const { clientX, clientY } = event;
    afterFrames(1, () => {
      if (document.activeElement !== input || !wholeSelected(input)) return;
      const at = document.caretPositionFromPoint?.(clientX, clientY);
      if (at?.offsetNode !== input) return;
      input.setSelectionRange(at.offset, at.offset);
    });
  };
  return { pressed, released };
}

const FOCUS_SELECT_SETTLED_FRAMES = 2;

function ignoreSelectOnceTouched(input: HTMLInputElement, touchedYet: () => boolean): void {
  const selectWhole = HTMLInputElement.prototype.select;
  input.select = () => {
    if (!touchedYet()) selectWhole.call(input);
  };
  afterFrames(FOCUS_SELECT_SETTLED_FRAMES, () => {
    Reflect.deleteProperty(input, 'select');
  });
}

export function keepFocusSelection(event: FocusEvent<HTMLInputElement>): void {
  const input = event.target;
  if (!(input instanceof HTMLInputElement)) return;
  let touched = false;
  ignoreSelectOnceTouched(input, () => touched);
  let kept: readonly [number, number] | null = null;
  const touch = (): void => {
    touched = true;
  };
  const keep = (): void => {
    kept = [input.selectionStart ?? input.value.length, input.selectionEnd ?? input.value.length];
  };
  for (const kind of USER_MOVES) input.addEventListener(kind, touch, { once: true });
  for (const kind of USER_EDITS) input.addEventListener(kind, keep);
  afterFrames(1, () => {
    for (const kind of USER_MOVES) input.removeEventListener(kind, touch);
    for (const kind of USER_EDITS) input.removeEventListener(kind, keep);
    if (document.activeElement !== input) return;
    if (!touched) input.select();
    else if (kept) input.setSelectionRange(kept[0], kept[1]);
  });
  const onTap = caretOnTap(input);
  input.addEventListener('pointerdown', onTap.pressed);
  input.addEventListener('pointerup', onTap.released);
  input.addEventListener(
    'blur',
    () => {
      input.removeEventListener('pointerdown', onTap.pressed);
      input.removeEventListener('pointerup', onTap.released);
    },
    { once: true },
  );
}
