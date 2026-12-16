import { useTimelineHost } from './host-scope';

const MS_PER_SECOND = 1000;

export function BeatLines({ offsetPx }: Readonly<{ offsetPx: number }>): JSX.Element | null {
  const { view, classes, useBeatLinesMs } = useTimelineHost();
  const px = view.use((state) => state.pxPerSecond);
  const kept = useBeatLinesMs();
  if (kept.length === 0) return null;
  return (
    <div className={classes.beatLayer} data-testid="animate-beat-lines" data-beats={String(kept.length)} aria-hidden="true">
      {kept.map((beat) => (
        <span key={beat} className={classes.beatLine} style={{ left: offsetPx + (beat / MS_PER_SECOND) * px }} />
      ))}
    </div>
  );
}
