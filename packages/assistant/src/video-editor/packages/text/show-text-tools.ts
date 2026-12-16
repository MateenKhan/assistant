import { type TextPiece, type TextToolKind, type ToolsMoment, textHost, textKit } from './host-port';

function toolKindOf(piece: TextPiece): TextToolKind {
  const kit = textKit();
  if (kit.isOverlay(piece)) return 'overlays';
  return kit.isCaption(piece.content) ? 'caption' : 'text';
}

export function showToolsFor(piece: TextPiece, moment: ToolsMoment): void {
  textHost().showTools(toolKindOf(piece), moment);
}
