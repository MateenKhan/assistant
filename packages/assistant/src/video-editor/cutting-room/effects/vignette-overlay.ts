import { NO_DARKENING, VIGNETTE_CLEAR_RADIUS_SHARE, vignetteDarkeningAtRadius } from './vignette';

export const VIGNETTE_STOP_SPACING = 0.05;
export const OVERLAY_ALPHA_DECIMALS = 4;
const PERCENT = 100;

export type GradientStop = { readonly offset: number; readonly blackAlpha: number };

function stopOffsets(): readonly number[] {
  const offsets = [0, VIGNETTE_CLEAR_RADIUS_SHARE];
  const steps = Math.round((1 - VIGNETTE_CLEAR_RADIUS_SHARE) / VIGNETTE_STOP_SPACING);
  for (let step = 1; step <= steps; step += 1) {
    offsets.push(Math.min(1, VIGNETTE_CLEAR_RADIUS_SHARE + step * VIGNETTE_STOP_SPACING));
  }
  return offsets;
}

const STOP_OFFSETS = Object.freeze(stopOffsets());

export function vignetteGradientStops(strength: number): readonly GradientStop[] {
  return STOP_OFFSETS.map((offset) => ({
    offset,
    blackAlpha: Number((NO_DARKENING - vignetteDarkeningAtRadius(offset, strength)).toFixed(OVERLAY_ALPHA_DECIMALS)),
  }));
}

export function vignetteCssBackground(strength: number): string {
  const stops = vignetteGradientStops(strength)
    .map((stop) => `rgba(0, 0, 0, ${stop.blackAlpha}) ${Number((stop.offset * PERCENT).toFixed(OVERLAY_ALPHA_DECIMALS))}%`)
    .join(', ');
  return `radial-gradient(ellipse farthest-corner at 50% 50%, ${stops})`;
}
