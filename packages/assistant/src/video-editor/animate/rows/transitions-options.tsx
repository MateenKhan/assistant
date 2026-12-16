import { SuggestPicker } from '../../ui/SuggestPicker';
import { TRANSITION_ROWS } from '../legacy/cutting-room/transitions/transition-table';
import { useVideoClips } from '../video-clips';
import { SliderField } from './audio-field';
import styles from './audio-rows.module.css';
import { ANIMATE_CAMERA_PIECE_ID, joinOf, setJoin, useAnimateTransitions } from './transitions-store';

const MS_PER_SECOND = 1000;
const LENGTH_MIN_S = 0.2;
const LENGTH_MAX_S = 2;
const LENGTH_STEP_S = 0.1;
const KIND_OPTIONS = TRANSITION_ROWS.map((row) => ({
  value: row.id,
  label: row.name,
}));
const CAMERA_NAME = 'Camera move';

type Piece = { readonly id: string; readonly name: string };

export function filmOrder(): Piece[] {
  const videos = [...useVideoClips.getState().clips].sort((a, b) => a.startS - b.startS);
  return [...videos.map((clip) => ({ id: clip.id, name: clip.name })), { id: ANIMATE_CAMERA_PIECE_ID, name: CAMERA_NAME }];
}

export default function TransitionsOptions(): JSX.Element {
  useVideoClips((state) => state.clips);
  const joins = useAnimateTransitions((state) => state.joins);
  const order = filmOrder();
  const pairs = order.slice(1).map((to, index) => ({ from: order[index], to }));
  return (
    <div className={styles.panel} data-testid="animate-transitions-options">
      {pairs.length === 0 && <span className={styles.note}>Add a video clip to the film; a transition goes between two clips.</span>}
      {pairs.map(({ from, to }) => {
        const join = joinOf(joins, from.id, to.id);
        const testId = `animate-transition-${from.id}`;
        return (
          <div key={`${from.id}-${to.id}`} className={styles.panel} data-testid={testId} data-kind={join.kind}>
            <span className={styles.heading}>
              {from.name} → {to.name}
            </span>
            <SuggestPicker
              label="Transition"
              testId={`${testId}-kind`}
              value={join.kind}
              options={KIND_OPTIONS}
              onChange={(kind) => setJoin({ ...join, kind })}
            />
            <SliderField
              label="Length"
              shown={`${(join.lengthMs / MS_PER_SECOND).toFixed(1)} s`}
              testId={`${testId}-length`}
              value={join.lengthMs / MS_PER_SECOND}
              min={LENGTH_MIN_S}
              max={LENGTH_MAX_S}
              step={LENGTH_STEP_S}
              onChange={(seconds) => setJoin({ ...join, lengthMs: seconds * MS_PER_SECOND })}
            />
          </div>
        );
      })}
      <span className={styles.note}>Transitions are drawn into the exported film.</span>
    </div>
  );
}
