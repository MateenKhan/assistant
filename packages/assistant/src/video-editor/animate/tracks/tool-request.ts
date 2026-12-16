import type { TextToolKind } from '../../packages/text';

export type RequestedToolId = 'media' | 'overlays' | 'composer' | TextToolKind;

type ToolListener = (toolId: RequestedToolId) => void;

const listeners = new Set<ToolListener>();

export function onToolRequest(listener: ToolListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function requestTool(toolId: RequestedToolId): void {
  for (const listener of listeners) listener(toolId);
}
