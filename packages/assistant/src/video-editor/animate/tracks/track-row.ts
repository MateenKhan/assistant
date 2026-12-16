import type { CSSProperties } from 'react';
import { rowDropLook, useDropHighlight } from '../../packages/timeline';
import { useRowOrder } from './row-order';
import { useTrackScope } from './track-scope';
import { useTracks } from './track-store';
import styles from './tracks.module.css';

export type TrackRowProps = {
  readonly className?: string;
  readonly style: CSSProperties;
  readonly 'data-row-key': string;
  readonly 'data-track-kind'?: string;
  readonly 'data-track-id'?: string;
  readonly 'data-track-last'?: string;
  readonly 'data-drop'?: string;
};

export function useTrackRow(laneKind: string, enabled: boolean): TrackRowProps {
  const scope = useTrackScope();
  const accepts = useDropHighlight((state) => state.accepts);
  const lastId = useTracks((state) => (scope ? state.order[scope.kind][state.order[scope.kind].length - 1] : undefined));
  const kind = scope?.kind ?? laneKind;
  const trackId = scope?.trackId ?? laneKind;
  const order = useRowOrder(trackId);
  const place = { style: { order }, 'data-row-key': trackId };
  if (!enabled && !scope) return place;
  return {
    ...place,
    className: styles.dropRow,
    'data-track-kind': kind,
    'data-track-id': trackId,
    'data-track-last': String(scope ? lastId === trackId : true),
    'data-drop': rowDropLook(accepts, kind),
  };
}
