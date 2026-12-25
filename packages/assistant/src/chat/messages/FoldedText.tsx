import { useMemo, useState } from 'react';
import { IconButton } from '../../ui/IconButton';
import { countLines } from './CodeBlock';
import { useMessageSettings } from './message-list-settings';

export type FoldedTextProps = {
  text: string;
};

export function FoldedText({ text }: FoldedTextProps) {
  const { userFoldLines, labels } = useMessageSettings();
  const [open, setOpen] = useState(false);
  const lines = useMemo(() => countLines(text), [text]);
  const folds = lines > userFoldLines;
  if (!folds) return <p dir="auto" className="assistant-prose" data-testid="message-text">{text}</p>;
  const title = text.slice(0, text.indexOf('\n')).trim();
  return (
    <div className="assistant-folded" data-folded={open ? 'false' : 'true'} data-testid="message-fold">
      <div className="assistant-folded-head">
        <span className="assistant-folded-title" data-testid="message-fold-title">
          {title}
        </span>
        <span className="assistant-quiet" data-testid="message-fold-count">
          {labels.lineCount(lines)}
        </span>
        <IconButton
          icon="chevron"
          size="small"
          pressed={open}
          aria-label={open ? labels.showLess : labels.showAll(lines)}
          data-testid="message-fold-toggle"
          onPress={() => setOpen(!open)}
        />
      </div>
      {open ? (
        <p dir="auto" className="assistant-prose" data-testid="message-text">
          {text}
        </p>
      ) : null}
    </div>
  );
}
