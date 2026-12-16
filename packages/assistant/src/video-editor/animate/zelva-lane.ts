import type { EventBlock } from './animate-model';
import { type LibraryFocus, patchAnimate } from './animate-store';

export const ZELVA_LANE_LABEL = 'Zelva';

export type ScreenLaneRow = {
  readonly dragLane: string;
  readonly blockLane: EventBlock['lane'];
  readonly screenLane: string;
  readonly menuLabel: string;
  readonly focus: LibraryFocus;
  readonly trimmable: boolean;
  readonly coloured: boolean;
};

export const SCREEN_LANE_ROWS: readonly ScreenLaneRow[] = [
  {
    dragLane: 'doors',
    blockLane: 'motion',
    screenLane: 'camera',
    menuLabel: 'Doors / drawers',
    focus: 'motion',
    trimmable: true,
    coloured: false,
  },
  {
    dragLane: 'style',
    blockLane: 'style',
    screenLane: 'camera',
    menuLabel: 'Reveal & style',
    focus: 'style',
    trimmable: false,
    coloured: true,
  },
];

export function eventRowsOn(screenLane: string): readonly ScreenLaneRow[] {
  return SCREEN_LANE_ROWS.filter((row) => row.screenLane === screenLane);
}

export function screenLaneOf(dragLane: string): string | null {
  return SCREEN_LANE_ROWS.find((row) => row.dragLane === dragLane)?.screenLane ?? null;
}

export type LaneMenuAction = { readonly id: string; readonly label: string; readonly run: () => void };

export function laneEventActions(screenLane: string): readonly LaneMenuAction[] {
  return eventRowsOn(screenLane).map((row) => ({
    id: row.focus,
    label: row.menuLabel,
    run: () => patchAnimate({ focus: row.focus }),
  }));
}
