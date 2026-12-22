import { useEffect } from 'react';
import { IconButton } from '../../ui/IconButton';

export type UndoNote = { readonly key: number; readonly text: string; readonly undo: () => void };

export type UndoToastProps = {
  note: UndoNote;
  undoLabel: string;
  dismissLabel: string;
  hideAfterMs: number;
  onGone: () => void;
  'data-testid': string;
};

export function UndoToast({ note, undoLabel, dismissLabel, hideAfterMs, onGone, 'data-testid': testId }: UndoToastProps) {
  useEffect(() => {
    const timer = setTimeout(onGone, hideAfterMs);
    return () => clearTimeout(timer);
  }, [note.key, hideAfterMs, onGone]);
  return (
    <div className="assistant-window-toast" role="status" data-testid={testId}>
      <span className="assistant-window-toast-text">{note.text}</span>
      <IconButton
        icon="undo"
        size="small"
        tone="accent"
        aria-label={undoLabel}
        data-testid={`${testId}-undo`}
        onPress={() => {
          note.undo();
          onGone();
        }}
      />
      <IconButton icon="close" size="small" aria-label={dismissLabel} data-testid={`${testId}-dismiss`} onPress={onGone} />
    </div>
  );
}
