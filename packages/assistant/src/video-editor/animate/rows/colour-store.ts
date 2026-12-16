import { create } from 'zustand';
import { cssFilterFor, NO_FILTER, warmthSvgFilterMarkup } from '../legacy/cutting-room/look/css-filter';
import { clampLook, type Look, NEUTRAL_LOOK } from '../legacy/cutting-room/look/look';

type ColourState = { readonly look: Look };

export const useAnimateColour = create<ColourState>(() => ({
  look: NEUTRAL_LOOK,
}));

const WARMTH_FILTER_ID = 'animate-film-warmth';
const STYLE_ID = 'animate-film-look-style';
const SVG_ID = 'animate-film-look-svg';
const PICTURE_SELECTOR = '[data-testid="animate-picture"], [data-testid="animate-video-picture"]';

export function setLook(look: Look): void {
  useAnimateColour.setState({ look: clampLook(look) });
}

function placed(id: string, tag: 'style' | 'div'): HTMLElement {
  const found = document.getElementById(id);
  if (found) return found;
  const made = document.createElement(tag);
  made.id = id;
  document.body.appendChild(made);
  return made;
}

/** An adjustment layer's colour (a CSS filter), drawn after the film's own colour. */
let adjustment: string | null = null;

function showLook(look: Look): void {
  const filter = cssFilterFor(look, WARMTH_FILTER_ID);
  placed(SVG_ID, 'div').innerHTML = filter === NO_FILTER ? '' : warmthSvgFilterMarkup(look, WARMTH_FILTER_ID);
  const parts = [filter === NO_FILTER ? '' : filter, adjustment ?? ''].filter(Boolean);
  placed(STYLE_ID, 'style').textContent = parts.length === 0 ? '' : `${PICTURE_SELECTOR} { filter: ${parts.join(' ')}; }`;
}

/** Sets (or clears) the adjustment layers' colour on the 3D view and the video in the preview. */
export function setPictureAdjustment(filter: string | null): void {
  if (filter === adjustment || typeof document === 'undefined') return;
  adjustment = filter;
  showLook(useAnimateColour.getState().look);
}

let following = false;

export function followLookPreview(): void {
  if (following || typeof document === 'undefined') return;
  following = true;
  showLook(useAnimateColour.getState().look);
  useAnimateColour.subscribe((state, before) => {
    if (state.look !== before.look) showLook(state.look);
  });
}
