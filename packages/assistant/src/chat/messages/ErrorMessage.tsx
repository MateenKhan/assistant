import { Icon } from '../../ui/Icon';
import { useMessageSettings } from './message-list-settings';
import type { MessageBodyProps } from './message-types';

export function localTime(at: number | string, locale: string | undefined, options: Intl.DateTimeFormatOptions): string {
  const date = new Date(at);
  return Number.isNaN(date.getTime()) ? '' : new Intl.DateTimeFormat(locale, options).format(date);
}

export function ErrorMessage({ message }: MessageBodyProps) {
  const { locale, resetTimeFormat, labels } = useMessageSettings();
  const resets = message.resetsAt === undefined ? '' : localTime(message.resetsAt, locale, resetTimeFormat);
  return (
    <div className="assistant-error" role="alert" data-testid="error-message">
      <Icon name="info" size={16} secondRole="danger" />
      <div className="assistant-error-text">
        <span>{message.text}</span>
        {message.code ? (
          <code className="assistant-error-code" data-testid="error-code">
            {message.code}
          </code>
        ) : null}
        {resets ? (
          <span className="assistant-quiet" data-testid="error-resets">
            {labels.resetsAt(resets)}
          </span>
        ) : null}
      </div>
    </div>
  );
}
