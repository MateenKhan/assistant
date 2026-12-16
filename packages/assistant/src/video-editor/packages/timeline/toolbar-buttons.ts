export const TIMELINE_BUTTONS = [
  'play',
  'time',
  'rate',
  'zoom',
  'history',
  'select',
  'razor',
  'split',
  'editExtra',
  'snap',
  'shortcuts',
  'end',
  'remove',
] as const;

export type TimelineButton = (typeof TIMELINE_BUTTONS)[number];

export type ShownButtons = (button: TimelineButton) => boolean;

export function shownButtons(wanted: readonly TimelineButton[] | undefined): ShownButtons {
  if (!wanted) return () => true;
  const set = new Set<TimelineButton>(wanted);
  return (button) => set.has(button);
}
