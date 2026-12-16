import type { MediaSource } from './media-menu';

export const MEDIA_TOOL_ID = 'media';

export type OpeningTool = { readonly tool: string; readonly view: MediaSource | null };

export const MEDIA_APP: OpeningTool = { tool: MEDIA_TOOL_ID, view: 'app' };

export function openingToolOf(rowIds: readonly string[], stored: string): OpeningTool {
  return rowIds.includes(stored) ? { tool: stored, view: null } : MEDIA_APP;
}
