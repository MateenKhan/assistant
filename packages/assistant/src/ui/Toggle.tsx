import { Tooltip } from './Tooltip';
import './ui.css';

export type ToggleProps = {
  'aria-label': string;
  'data-testid': string;
  checked: boolean;
  onChange: (next: boolean) => void;
  disabledReason?: string;
};

export function Toggle({ 'aria-label': label, 'data-testid': testId, checked, onChange, disabledReason }: ToggleProps) {
  const disabled = disabledReason !== undefined && disabledReason !== '';
  return (
    <Tooltip text={disabled ? disabledReason : label} data-testid={`${testId}-tip`}>
      {(describedBy) => (
        <button
          type="button"
          role="switch"
          className="assistant-toggle"
          aria-label={label}
          aria-checked={checked}
          aria-disabled={disabled || undefined}
          aria-describedby={disabled ? describedBy : undefined}
          data-testid={testId}
          onClick={disabled ? undefined : () => onChange(!checked)}
        >
          <span className="assistant-toggle-knob" />
        </button>
      )}
    </Tooltip>
  );
}
