import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { IconButton } from '../../ui/IconButton';
import { useMessageSettings } from './message-list-settings';

export type QuestionEditorProps = {
  text: string;
  onDone: (text: string | null) => void;
};

export function QuestionEditor({ text, onDone }: QuestionEditorProps) {
  const { labels } = useMessageSettings();
  const [value, setValue] = useState(text);
  const field = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    const element = field.current;
    if (!element) return;
    element.focus();
    element.setSelectionRange(element.value.length, element.value.length);
  }, []);
  const save = (): void => {
    const next = value.trim();
    onDone(next === '' || next === text ? null : next);
  };
  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>): void => {
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      onDone(null);
    } else if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
      event.preventDefault();
      save();
    }
  };
  return (
    <div className="assistant-question-editor" data-testid="message-editor">
      <textarea
        ref={field}
        className="assistant-question-editor-input"
        aria-label={labels.editField}
        data-testid="message-editor-input"
        rows={Math.min(8, Math.max(2, value.split('\n').length))}
        value={value}
        onChange={(event) => setValue(event.target.value)}
        onKeyDown={onKeyDown}
      />
      <div className="assistant-question-editor-steps">
        <IconButton icon="close" size="small" aria-label={labels.cancelEdit} data-testid="message-editor-cancel" onPress={() => onDone(null)} />
        <IconButton icon="arrow-up" size="small" tone="accent" aria-label={labels.saveEdit} data-testid="message-editor-save" onPress={save} />
      </div>
    </div>
  );
}
