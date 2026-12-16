import { IconButton } from '../../components/IconButton';
import { sharedAudioContext } from './audio-unlock';
import styles from './composer.module.css';
import { showPads, useComposerUi } from './composer-ui';
import { IconRecord, RECORD_COUNT_ICONS } from './instrument-icons';

async function toggleTake(): Promise<void> {
  sharedAudioContext();
  const ui = useComposerUi.getState();
  if (ui.phase === 'idle') showPads(ui.instrument);
  (await import('./composer-engine')).toggleRecording();
}

export function ComposerRecordButton(): JSX.Element {
  const phase = useComposerUi((state) => state.phase);
  const countLeft = useComposerUi((state) => state.countLeft);
  const live = phase !== 'idle';
  return (
    <span className={styles.recordWrap} data-phase={phase}>
      <IconButton
        icon={phase === 'count' ? (RECORD_COUNT_ICONS[countLeft] ?? IconRecord) : IconRecord}
        label={live ? 'Stop recording and keep the loop' : 'Record music on the pads'}
        testId="composer-record"
        tone="danger"
        pressed={live}
        side="top"
        onClick={() => void toggleTake()}
      />
    </span>
  );
}
