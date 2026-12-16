import type { ColourRole } from '../config/assistant-config';
import { Icon } from './Icon';
import type { IconName } from './icon-paths';
import { Tooltip } from './Tooltip';
import './ui.css';

export type IconButtonProps = {
  'aria-label': string;
  'data-testid': string;
  icon: IconName;
  secondRole?: ColourRole;
  pressed?: boolean;
  disabledReason?: string;
  size?: 'normal' | 'small';
  tone?: 'plain' | 'accent' | 'danger';
  onPress?: () => void;
};

export function IconButton({
  'aria-label': label,
  'data-testid': testId,
  icon,
  secondRole,
  pressed,
  disabledReason,
  size = 'normal',
  tone = 'plain',
  onPress,
}: IconButtonProps) {
  const disabled = disabledReason !== undefined && disabledReason !== '';
  return (
    <Tooltip text={disabled ? disabledReason : label} data-testid={`${testId}-tip`}>
      {(describedBy) => (
        <button
          type="button"
          className="assistant-icon-button"
          data-size={size}
          data-tone={tone}
          aria-label={label}
          data-testid={testId}
          aria-pressed={pressed}
          aria-disabled={disabled || undefined}
          aria-describedby={disabled ? describedBy : undefined}
          onClick={disabled ? undefined : onPress}
        >
          <Icon name={icon} secondRole={secondRole} size={size === 'small' ? 16 : 20} />
        </button>
      )}
    </Tooltip>
  );
}
