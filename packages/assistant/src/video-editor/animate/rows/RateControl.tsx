import { IconButton } from '../../components/IconButton';
import { IconRetry } from '../../components/EditorIcons';
import { PLAY_RATES, stepPlayRate, useAnimate } from '../animate-store';
import { toggleLoop, useAnimateLoop, useLoopPlayback } from '../project/play-loop';
import { IconWatchFaster, IconWatchSlower } from './RateIcons';
import styles from './speed-rows.module.css';

function LoopButton(): JSX.Element {
  const loop = useAnimateLoop((state) => state.loop);
  useLoopPlayback();
  return (
    <IconButton
      icon={IconRetry}
      label={loop ? 'Loop: on (play starts again at the end)' : 'Loop: off'}
      testId="animate-loop"
      side="top"
      hitPad
      pressed={loop}
      onClick={toggleLoop}
    />
  );
}

export function RateControl(): JSX.Element {
  const rate = useAnimate((state) => state.playRate);
  return (
    <span className={styles.rate} data-testid="animate-rate">
      <IconButton
        icon={IconWatchSlower}
        label="Watch slower (the film itself does not change)"
        testId="animate-rate-slower"
        side="top"
        hitPad
        disabled={rate <= PLAY_RATES[0]}
        onClick={() => stepPlayRate(-1)}
      />
      <span data-testid="animate-rate-value">{rate}×</span>
      <IconButton
        icon={IconWatchFaster}
        label="Watch faster (the film itself does not change)"
        testId="animate-rate-faster"
        side="top"
        hitPad
        disabled={rate >= PLAY_RATES[PLAY_RATES.length - 1]}
        onClick={() => stepPlayRate(1)}
      />
      <LoopButton />
    </span>
  );
}
