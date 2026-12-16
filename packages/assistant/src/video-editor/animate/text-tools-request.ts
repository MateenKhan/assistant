import type { TextToolKind, ToolsMoment } from '../packages/text';
import { onToolRequest, requestTool } from './tracks/tool-request';

type TextToolsListener = (kind: TextToolKind, moment: ToolsMoment) => void;

const listeners = new Set<TextToolsListener>();
let relayingTextRequest = false;

export function onTextToolsRequest(listener: TextToolsListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function onOtherToolRequest(listener: (toolId: string) => void): () => void {
  return onToolRequest((toolId) => {
    if (!relayingTextRequest) listener(toolId);
  });
}

export function requestTextTools(kind: TextToolKind, moment: ToolsMoment): void {
  relayingTextRequest = true;
  try {
    requestTool(kind);
  } finally {
    relayingTextRequest = false;
  }
  for (const listener of listeners) listener(kind, moment);
}
