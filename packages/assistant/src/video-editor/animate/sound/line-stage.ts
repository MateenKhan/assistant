import type { SoundStage } from '../../packages/composer';
import { useComposer } from '../../packages/composer';
import { useAnimate } from '../animate-store';
import { useSoundSettings } from './sound-settings';
import { isFlatLine, lineGainAt } from './volume-line';

export function hasTrackLine(trackId: string): boolean {
  return !isFlatLine(useSoundSettings.getState().lines?.[trackId]);
}

export function trackLineStage(context: BaseAudioContext, trackId: string): SoundStage {
  const gain = context.createGain();
  const follow = (): void => {
    const track = useComposer.getState().tracks.find((one) => one.id === trackId);
    const line = useSoundSettings.getState().lines?.[trackId];
    gain.gain.value = lineGainAt(line, useAnimate.getState().playMs - (track?.startMs ?? 0));
  };
  follow();
  const stops = [useAnimate.subscribe(follow), useSoundSettings.subscribe(follow)];
  return {
    input: gain,
    output: gain,
    release: () => {
      for (const stop of stops) stop();
      gain.disconnect();
    },
  };
}
