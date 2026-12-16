import { type ComponentType, type CSSProperties, type ReactNode, useRef } from 'react';
import { useRowOrder } from './row-order';
import { ScopedTrackHeader } from './TrackHeader';
import { useTrackRow } from './track-row';
import { TrackScope, useTrackScope } from './track-scope';
import { TRACK_KINDS, type TrackKind, useTracks } from './track-store';
import { useVisibleRows, VIRTUAL_FROM_ROWS } from './use-visible-rows';

const ROWS_PLACED_ONE_BY_ONE: CSSProperties = { display: 'contents' };

export function isTrackKind(lane: string): lane is TrackKind {
  return (TRACK_KINDS as readonly string[]).includes(lane);
}

export function TrackRows({ kind, children }: Readonly<{ kind: TrackKind; children: (index: number) => ReactNode }>): JSX.Element {
  const ids = useTracks((state) => state.order[kind]);
  const box = useRef<HTMLDivElement>(null);
  const { first, last, rowPx } = useVisibleRows(box, ids.length);
  const order = useRowOrder(ids[0]);
  return (
    <div ref={box} data-track-group={kind} style={ids.length > VIRTUAL_FROM_ROWS ? { order } : ROWS_PLACED_ONE_BY_ONE}>
      {first > 0 && <div style={{ height: first * rowPx }} />}
      {ids.slice(first, last + 1).map((trackId, offset) => (
        <TrackScope key={trackId} scope={{ kind, trackId, index: first + offset }}>
          {children(first + offset)}
        </TrackScope>
      ))}
      {last < ids.length - 1 && <div style={{ height: (ids.length - 1 - last) * rowPx }} />}
    </div>
  );
}

export function TrackLaneRow({
  lane,
  label,
  rowClassName,
  trackClassName,
  Lane,
  pixelsPerSecond,
}: Readonly<{
  lane: string;
  label: string;
  rowClassName: string;
  trackClassName: string;
  Lane: ComponentType<{ pixelsPerSecond: number }>;
  pixelsPerSecond: number;
}>): JSX.Element {
  const row = useTrackRow(lane, true);
  const scope = useTrackScope();
  const rowId = scope && scope.index > 0 ? scope.trackId : lane;
  return (
    <div {...row} className={`${rowClassName} ${row.className ?? ''}`} data-testid={`animate-lane-${rowId}`}>
      <ScopedTrackHeader label={label} />
      <div className={trackClassName}>
        <Lane pixelsPerSecond={pixelsPerSecond} />
      </div>
    </div>
  );
}
