import { ComposerRecordButton } from '../packages/composer';
import { Timeline, type TimelineButton, TimelineToolbar, useTimelineShortcuts } from '../packages/timeline';
import { usePlayClock } from './play-clock';
import styles from './standalone-composer.module.css';

const SOUND_LANES: readonly string[] = ['audio'];
const MUSIC_BUTTONS: readonly TimelineButton[] = [
  'play',
  'time',
  'rate',
  'zoom',
  'history',
  'select',
  'razor',
  'split',
  'snap',
  'shortcuts',
  'remove',
];

export function StandaloneTimeline(): JSX.Element {
  usePlayClock();
  useTimelineShortcuts();
  return (
    <div className={styles.timeline}>
      <TimelineToolbar freeCameraButton={false} buttons={MUSIC_BUTTONS} transportExtra={<ComposerRecordButton />} />
      <Timeline lanes={SOUND_LANES} />
    </div>
  );
}
