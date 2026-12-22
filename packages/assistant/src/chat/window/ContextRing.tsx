import { ringShown } from './window-settings';
import { useWindow } from './window-context';

export type ContextRingProps = {
  value: number | undefined;
  'data-testid'?: string;
};

const RADIUS = 9;
const AROUND = 2 * Math.PI * RADIUS;
const NEARLY_FULL = 0.9;

export function ContextRing({ value, 'data-testid': testId = 'context-ring' }: ContextRingProps) {
  const { settings, openInfo } = useWindow();
  if (value === undefined || !ringShown(value, settings.contextRing, settings.contextRingFrom)) return null;
  const share = Math.min(1, Math.max(0, value));
  const label = settings.labels.context(Math.round(share * 100));
  return (
    <button
      type="button"
      className="assistant-window-ring"
      aria-label={label}
      title={label}
      data-testid={testId}
      data-full={share >= NEARLY_FULL || undefined}
      onClick={openInfo}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
        <circle className="assistant-window-ring-track" cx="12" cy="12" r={RADIUS} />
        <circle
          className="assistant-window-ring-fill"
          cx="12"
          cy="12"
          r={RADIUS}
          strokeDasharray={`${AROUND * share} ${AROUND}`}
          transform="rotate(-90 12 12)"
        />
      </svg>
    </button>
  );
}
