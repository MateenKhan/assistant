import { createElement, lazy, Suspense } from 'react';
import { loadComposerLane } from '../../packages/composer';
import type { TimelineLaneRow } from './timeline-lanes';

const ComposerLane = lazy(loadComposerLane);

export type ComposerLaneSlotProps = {
  readonly pixelsPerSecond: number;
  readonly rowId?: string;
  readonly home?: boolean;
  readonly knownRows?: readonly string[];
  readonly ownDrag?: boolean;
};

export function ComposerLaneSlot(props: Readonly<ComposerLaneSlotProps>): JSX.Element {
  return createElement(Suspense, { fallback: null }, createElement(ComposerLane, props));
}

export const COMPOSER_LANES: readonly TimelineLaneRow[] = [{ lane: 'music', label: 'Music', Lane: ComposerLaneSlot }];
