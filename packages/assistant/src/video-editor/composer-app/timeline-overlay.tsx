import type { RefObject } from 'react';
import type { PasteFamily } from '../animate/tracks/paste-files';
import { TimelineClipMenu } from '../animate/tracks/TimelineClipMenu';
import { useFileDrop } from '../animate/tracks/use-file-drop';

const TAKEN_FAMILIES: readonly PasteFamily[] = ['sound'];

export default function TimelineOverlay({ rootRef }: Readonly<{ rootRef: RefObject<HTMLElement> }>): JSX.Element {
  useFileDrop(rootRef, true);
  return <TimelineClipMenu rootRef={rootRef} takes={TAKEN_FAMILIES} />;
}
