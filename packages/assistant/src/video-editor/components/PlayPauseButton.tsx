import type { CSSProperties } from 'react';
import { type ButtonTone, IconButton } from './IconButton';
import { IconPlay } from './EditorIcons';
import { IconPause, IconReplay } from './PlayIcons';

export type PlayButtonState = 'play' | 'pause' | 'replay';

const LOOK = {
  play: { icon: IconPlay, label: 'Play' },
  pause: { icon: IconPause, label: 'Pause' },
  replay: { icon: IconReplay, label: 'Play again' },
} as const;

const ROUND_ICON_PX = 18;

export type RoundPlayLook = { readonly className: string; readonly iconStyle?: CSSProperties };

export function PlayPauseButton({
  state,
  onPress,
  testId,
  playLabel,
  tone,
  tooltip,
  pressed,
  data,
  round,
}: Readonly<{
  state: PlayButtonState;
  onPress: () => void;
  testId: string;
  playLabel?: string;
  tone?: ButtonTone;
  tooltip?: boolean;
  pressed?: boolean;
  data?: Record<string, string>;
  round?: RoundPlayLook;
}>): JSX.Element {
  const { icon: Icon, label } = LOOK[state];
  const text = state === 'play' && playLabel ? playLabel : label;
  if (round)
    return (
      <button type="button" className={round.className} aria-label={text} data-testid={testId} onClick={onPress}>
        <Icon size={ROUND_ICON_PX} style={round.iconStyle} />
      </button>
    );
  return (
    <IconButton icon={Icon} label={text} tone={tone} testId={testId} tooltip={tooltip} pressed={pressed} data={data} onClick={onPress} />
  );
}

export function playButtonState(playing: boolean): PlayButtonState {
  return playing ? 'pause' : 'play';
}
