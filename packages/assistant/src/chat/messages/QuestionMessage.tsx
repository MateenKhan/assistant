import { useState } from 'react';
import { IconButton } from '../../ui/IconButton';
import { CopyButton } from './CopyButton';
import { ImageChips } from './ImageChips';
import { LongText } from './LongText';
import { useMessageActions } from './message-actions';
import { useMessageSettings } from './message-list-settings';
import type { MessageBodyProps } from './message-types';
import { MessageTime } from './MessageTime';
import { QuestionEditor } from './QuestionEditor';
import { VideoClips } from './VideoClips';

export function QuestionMessage({ message }: MessageBodyProps) {
  const { labels } = useMessageSettings();
  const { onEditQuestion } = useMessageActions();
  const [editing, setEditing] = useState(false);
  if (editing && onEditQuestion) {
    return (
      <div className="assistant-question" data-testid="user-message">
        <QuestionEditor
          text={message.text}
          onDone={(text) => {
            setEditing(false);
            if (text !== null) onEditQuestion(message.id, text);
          }}
        />
      </div>
    );
  }
  return (
    <div className="assistant-question" data-testid="user-message">
      <div className="assistant-question-box">
        <ImageChips images={message.images} />
        <VideoClips videos={message.videos} />
        <LongText text={message.text} />
      </div>
      <div className="assistant-actions" data-testid="message-actions">
        <MessageTime at={message.at} />
        {onEditQuestion ? (
          <IconButton icon="edit" size="small" aria-label={labels.editQuestion} data-testid="message-edit" onPress={() => setEditing(true)} />
        ) : null}
        <CopyButton aria-label={labels.copyMessage} data-testid="message-copy" text={() => message.text} />
      </div>
    </div>
  );
}
