import { Icon } from './Icon';
import { IconButton } from './IconButton';
import type { IconName } from './icon-paths';
import { useUiWords } from './use-ui-words';
import './ui.css';

export type ChipProps = {
  label: string;
  'data-testid': string;
  icon?: IconName;
  onRemove?: () => void;
};

export function Chip({ label, icon, onRemove, 'data-testid': testId }: ChipProps) {
  const words = useUiWords();
  return (
    <span className="assistant-chip" data-testid={testId}>
      {icon ? <Icon name={icon} size={16} /> : null}
      <span className="assistant-chip-text">{label}</span>
      {onRemove ? (
        <IconButton
          icon="close"
          size="small"
          aria-label={words.say('ui.remove', { name: label })}
          data-testid={`${testId}-remove`}
          onPress={onRemove}
        />
      ) : null}
    </span>
  );
}
