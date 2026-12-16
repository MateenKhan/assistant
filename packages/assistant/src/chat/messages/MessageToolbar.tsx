import { CopyButton } from './CopyButton';
import { useMessageSettings } from './message-list-settings';
import type { ChatMessage } from './message-types';

export type MessageToolbarProps = {
  message: ChatMessage;
};

export function MessageToolbar({ message }: MessageToolbarProps) {
  const { showModelLine, labels } = useMessageSettings();
  const model = showModelLine ? message.model : undefined;
  return (
    <div className="assistant-message-tools">
      <CopyButton aria-label={labels.copyMessage} data-testid="message-copy" text={() => message.text} />
      {model ? (
        <span className="assistant-quiet assistant-model-line" data-testid="message-model">
          <span>{model.name}</span>
          {model.credits !== undefined ? <span>{labels.credits(model.credits)}</span> : null}
        </span>
      ) : null}
    </div>
  );
}
