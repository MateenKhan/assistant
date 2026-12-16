import { AnimateAudioLane, AudioClipsTrack } from './AnimateAudioLane';
import styles from './sound-row-lane.module.css';
import { ComposerLaneSlot } from './tools/composer-lanes';
import { composedHomeRow } from './tracks/sound-rows';
import { useTrackScope } from './tracks/track-scope';
import { useTracks } from './tracks/track-store';

export function SoundRowLane({ pixelsPerSecond }: Readonly<{ pixelsPerSecond: number }>): JSX.Element {
  const scope = useTrackScope();
  const rows = useTracks((state) => state.order.audio);
  const Clips = scope && scope.index > 0 ? AudioClipsTrack : AnimateAudioLane;
  return (
    <div className={styles.composedRow}>
      <ComposerLaneSlot
        pixelsPerSecond={pixelsPerSecond}
        rowId={scope?.trackId}
        home={scope !== null && scope.trackId === composedHomeRow(rows)}
        knownRows={rows}
        ownDrag={false}
      />
      <div className={styles.clipsLayer}>
        <Clips pixelsPerSecond={pixelsPerSecond} />
      </div>
    </div>
  );
}
