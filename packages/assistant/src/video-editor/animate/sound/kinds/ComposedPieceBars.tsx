import { useComposer } from '../../../packages/composer';
import type { PieceBarsProps } from '../sound-piece-kinds';
import { TrackSoundBars } from '../TrackSoundBars';

export function ComposedPieceBars({ id, widthPx }: PieceBarsProps): JSX.Element | null {
  const track = useComposer((state) => state.tracks.find((each) => each.id === id) ?? null);
  return track ? <TrackSoundBars track={track} widthPx={widthPx} /> : null;
}
