import { requestTool } from '../tracks/tool-request';
import type { MediaSource } from './media-menu';
import { MEDIA_APP, MEDIA_TOOL_ID } from './media-tool-id';

type ViewListener = (source: MediaSource) => void;

const listeners = new Set<ViewListener>();
let wanted: MediaSource | null = null;
let userLeft = false;

export function onMediaViewRequest(listener: ViewListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function wantedMediaView(): MediaSource | null {
  return wanted;
}

export function requestMediaView(source: MediaSource): void {
  wanted = source;
  for (const listener of listeners) listener(source);
}

export function requestOpeningMediaView(source: MediaSource): void {
  if (!userLeft) wanted = source;
}

export function mediaViewLeft(): void {
  wanted = null;
  userLeft = true;
}

export function openMediaApp(): void {
  if (MEDIA_APP.view) requestMediaView(MEDIA_APP.view);
  requestTool(MEDIA_TOOL_ID);
}
