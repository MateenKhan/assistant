import { CAPTION_YELLOW } from '../text/caption-styles';
import { overlayRow } from './overlay-rows';

export interface OverlayFields {
  readonly kindId: string;
  readonly accent: string;
}

export const OVERLAY_ACCENT = CAPTION_YELLOW;

const HEX_COLOUR = /^#(?:[0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function readOverlay(saved: unknown): OverlayFields | null {
  if (!isRecord(saved) || typeof saved.kindId !== 'string' || !overlayRow(saved.kindId)) return null;
  return { kindId: saved.kindId, accent: typeof saved.accent === 'string' && HEX_COLOUR.test(saved.accent) ? saved.accent : OVERLAY_ACCENT };
}
