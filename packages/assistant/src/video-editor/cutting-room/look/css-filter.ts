import { lookFactors, UNCHANGED_FACTOR } from './look-factors';
import { lookToColorMatrix, warmthMatrix } from './look-matrix';
import type { ColorMatrix } from './color-matrix';
import type { Look } from './look';

export const NO_FILTER = 'none';

export function cssFilterFor(look: Look, warmthFilterId: string): string {
  const factors = lookFactors(look);
  const parts: string[] = [];
  if (factors.brightness !== UNCHANGED_FACTOR) parts.push(`brightness(${factors.brightness})`);
  if (factors.contrast !== UNCHANGED_FACTOR) parts.push(`contrast(${factors.contrast})`);
  if (factors.saturation !== UNCHANGED_FACTOR) parts.push(`saturate(${factors.saturation})`);
  if (factors.redGain !== UNCHANGED_FACTOR) parts.push(`url(#${warmthFilterId})`);
  return parts.length === 0 ? NO_FILTER : parts.join(' ');
}

export function svgFilterMarkup(matrix: ColorMatrix, filterId: string): string {
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="0" height="0" aria-hidden="true">` +
    `<filter id="${filterId}" color-interpolation-filters="sRGB">` +
    `<feColorMatrix type="matrix" values="${matrix.join(' ')}"/></filter></svg>`
  );
}

export function warmthSvgFilterMarkup(look: Look, warmthFilterId: string): string {
  const { redGain, blueGain } = lookFactors(look);
  return svgFilterMarkup(warmthMatrix(redGain, blueGain), warmthFilterId);
}

export function wholeLookSvgFilterMarkup(look: Look, filterId: string): string {
  return svgFilterMarkup(lookToColorMatrix(look), filterId);
}

export function wholeLookCssFilter(filterId: string): string {
  return `url(#${filterId})`;
}