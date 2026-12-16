import { expectNoCaseLeft } from '../unhandled-case';
export type ScrubFadeTarget = 'input' | 'roller' | 'arrow-up' | 'arrow-down';

export const SCRUB_FADE_SLOP_PX = 4;

export interface ScrubFadeState {
  readonly armed: boolean;
  readonly fading: boolean;
}

export const INITIAL_SCRUB_FADE_STATE: ScrubFadeState = { armed: false, fading: false };

export type ScrubFadeEvent =
  | { type: 'scrubStart'; target: ScrubFadeTarget }
  | { type: 'scrubProgress'; dy: number }
  | { type: 'scrubEnd' }
  | { type: 'interrupt' };

function isFadeableTarget(target: ScrubFadeTarget): boolean {
  return target === 'roller' || target === 'input';
}

export function scrubFadeReducer(state: ScrubFadeState, event: ScrubFadeEvent): ScrubFadeState {
  switch (event.type) {
    case 'scrubStart':
      return isFadeableTarget(event.target) ? { armed: true, fading: false } : INITIAL_SCRUB_FADE_STATE;
    case 'scrubProgress':
      if (!state.armed) return state;
      if (state.fading) return state;
      return Math.abs(event.dy) >= SCRUB_FADE_SLOP_PX ? { armed: true, fading: true } : state;
    case 'scrubEnd':
    case 'interrupt':
      return INITIAL_SCRUB_FADE_STATE;
    default:
      expectNoCaseLeft(event);
      return state;
  }
}
