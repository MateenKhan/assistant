import { Icon } from '../../ui/Icon';
import type { MessageBodyProps } from './message-types';

export function NoteMessage({ message }: MessageBodyProps) {
  return (
    <p className="assistant-note" data-testid="note-message">
      <Icon name="info" size={16} />
      <span>{message.text}</span>
    </p>
  );
}
