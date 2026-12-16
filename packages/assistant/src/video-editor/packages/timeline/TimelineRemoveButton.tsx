import type { CSSProperties } from 'react';
import { IconButton } from '../../components/IconButton';
import { IconDelete } from '../../components/PanelIcons';
import { useTimelineHost } from './host-scope';
import { TIMELINE_TEST_ID } from './timeline-size';

export const REMOVE_SLOT_TEST_ID = 'animate-remove-slot';
const FADE_IN_MS = 150;

export function removeSlotStyle(shown: boolean): CSSProperties {
  return shown
    ? { display: 'inline-flex', opacity: 1, visibility: 'visible', transition: `opacity ${FADE_IN_MS}ms ease-out` }
    : { display: 'inline-flex', opacity: 0, visibility: 'hidden', transition: 'none' };
}

function focusTimeline(): void {
  const timeline = document.querySelector<HTMLElement>(`[data-testid="${TIMELINE_TEST_ID}"]`);
  timeline?.focus({ preventScroll: true });
}

export function TimelineRemoveButton({ hue }: Readonly<{ hue?: string }>): JSX.Element {
  const { edits } = useTimelineHost();
  const shown = edits.useSelected();
  const remove = (): void => {
    edits.removeSelection();
    focusTimeline();
  };
  return (
    <span style={removeSlotStyle(shown)} aria-hidden={!shown} data-testid={REMOVE_SLOT_TEST_ID} data-shown={shown ? 'true' : 'false'}>
      <IconButton
        icon={IconDelete}
        hue={hue}
        label="Remove the selected piece (Delete)"
        tone="danger"
        testId="animate-remove"
        side="top"
        onClick={remove}
      />
    </span>
  );
}
