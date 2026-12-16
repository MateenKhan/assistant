import { useRef } from 'react';
import { IconButton } from '../../components/IconButton';
import { NumberField } from '../../components/NumberField';
import { sharedAudioContext } from './audio-unlock';
import { clampTempo, MAX_TEMPO_BPM, MIN_TEMPO_BPM, MS_PER_SECOND, SECONDS_PER_MINUTE } from './composer-model';
import { setTrackTempo, useComposer } from './composer-store';
import { patchComposerUi, setFavouriting, useComposerUi } from './composer-ui';
import { IconCountIn, IconFavourite, IconMetronome, IconTapTempo } from './instrument-icons';
import { stopRunningLesson } from './tutorial-store';

const TAP_RESET_MS = 2000;
const TAPS_KEPT = 6;

type QuickControlProps = Readonly<{ testId: string; captioned?: boolean }>;

export type HeardTempo = Readonly<{ bpm: number; setTempo: (bpm: number) => void }>;

export function unlessLessonStops(action: () => void): () => void {
  return () => {
    if (!stopRunningLesson()) action();
  };
}

function setNextTempo(bpm: number): void {
  patchComposerUi({ tempo: bpm });
}

export function useHeardTempo(): HeardTempo {
  const selectedTrackId = useComposerUi((state) => state.selectedTrackId);
  const nextTempo = useComposerUi((state) => state.tempo);
  const trackTempo = useComposer((state) => state.tracks.find((track) => track.id === selectedTrackId)?.bpm);
  if (trackTempo === undefined || selectedTrackId === null) return { bpm: nextTempo, setTempo: setNextTempo };
  return { bpm: trackTempo, setTempo: (bpm) => setTrackTempo(selectedTrackId, bpm) };
}

function useTapTempo(onTempo: (bpm: number) => void): () => void {
  const taps = useRef<number[]>([]);
  return () => {
    sharedAudioContext();
    void import('./composer-engine').then((engine) => engine.tapClick());
    const now = performance.now();
    const kept = taps.current.filter((at) => now - at < TAP_RESET_MS * 2);
    if (kept.length > 0 && now - kept[kept.length - 1] > TAP_RESET_MS) kept.length = 0;
    kept.push(now);
    taps.current = kept.slice(-TAPS_KEPT);
    if (taps.current.length < 2) return;
    const span = taps.current[taps.current.length - 1] - taps.current[0];
    onTempo(clampTempo((SECONDS_PER_MINUTE * MS_PER_SECOND * (taps.current.length - 1)) / span));
  };
}

export function TempoField({ testId, tempo }: Readonly<{ testId: string; tempo: HeardTempo }>): JSX.Element {
  return (
    <NumberField
      field={`${testId}-bpm`}
      testid={`${testId}-bpm`}
      label="Tempo"
      value={tempo.bpm}
      min={MIN_TEMPO_BPM}
      max={MAX_TEMPO_BPM}
      unitless
      suffix="bpm"
      compact
      onCommit={(value) => tempo.setTempo(clampTempo(value))}
    />
  );
}

export function TapTempoButton({ testId, tempo }: Readonly<{ testId: string; tempo: HeardTempo }>): JSX.Element {
  const tap = useTapTempo(tempo.setTempo);
  return <IconButton icon={IconTapTempo} label="Tap tempo: tap in time, twice or more" testId={testId} tooltip={false} onClick={tap} />;
}

export function ClickToggle({ testId, captioned = false }: QuickControlProps): JSX.Element {
  const click = useComposerUi((state) => state.click);
  return (
    <IconButton
      icon={IconMetronome}
      label="Click on every beat while recording"
      caption={captioned ? 'Click' : undefined}
      testId={testId}
      pressed={click}
      tooltip={false}
      onClick={() => patchComposerUi({ click: !click })}
    />
  );
}

export function CountInToggle({ testId, captioned = false }: QuickControlProps): JSX.Element {
  const countIn = useComposerUi((state) => state.countIn);
  return (
    <IconButton
      icon={IconCountIn}
      label="Count 3, 2, 1 on the record button before recording"
      caption={captioned ? 'Count-in' : undefined}
      testId={testId}
      pressed={countIn}
      tooltip={false}
      onClick={() => patchComposerUi({ countIn: !countIn })}
    />
  );
}

export function FavouriteToggle({ testId, captioned = false }: QuickControlProps): JSX.Element {
  const favouriting = useComposerUi((state) => state.favouriting);
  return (
    <IconButton
      icon={IconFavourite}
      label="Mark favourites: tap a pad to add it to your Favourites grid or take it off"
      caption={captioned ? 'Favourite' : undefined}
      testId={testId}
      pressed={favouriting}
      tooltip={false}
      onClick={unlessLessonStops(() => setFavouriting(!favouriting))}
    />
  );
}
