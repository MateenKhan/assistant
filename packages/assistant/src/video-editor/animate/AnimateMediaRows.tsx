import type { TimelineRowsProps } from '../packages/timeline';
import styles from './animate-view.module.css';
import { AnimateVideoLane } from './AnimateVideoLane';
import { EXTRA_TIMELINE_LANES } from './tools/timeline-lanes';
import { isTrackKind, TrackLaneRow, TrackRows } from './tracks/TrackRows';

type MediaRowsProps = Pick<TimelineRowsProps, 'px' | 'shows'>;

export function AnimateMediaRows({ px, shows }: MediaRowsProps): JSX.Element {
  return (
    <>
      {!shows('video') && <TrackRows kind="video">{() => <AnimateVideoLane />}</TrackRows>}
      {EXTRA_TIMELINE_LANES.map(({ lane, label, Lane }) =>
        isTrackKind(lane) && !shows(lane) ? (
          <TrackRows key={lane} kind={lane}>
            {() => (
              <TrackLaneRow
                lane={lane}
                label={label}
                rowClassName={`${styles.row} ${styles.laneRow} ${styles.laneThin}`}
                trackClassName={styles.track}
                Lane={Lane}
                pixelsPerSecond={px}
              />
            )}
          </TrackRows>
        ) : (
          <div
            key={lane}
            className={`${styles.row} ${styles.laneRow} ${styles.laneThin}`}
            data-testid={`animate-lane-${lane}`}
            style={shows(lane)}
          >
            <div className={styles.laneHeader}>
              <span>{label}</span>
            </div>
            <div className={styles.track}>
              <Lane pixelsPerSecond={px} />
            </div>
          </div>
        ),
      )}
    </>
  );
}
