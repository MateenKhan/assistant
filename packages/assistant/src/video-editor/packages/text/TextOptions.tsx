import { IconButton } from '../../components/IconButton';
import { textHost, textKit } from './host-port';
import { SelectedTextTools } from './SelectedTextTools';
import styles from './text.module.css';
import { addCaptionAt } from './text-actions';
import { useTextInput } from './use-text-input';

export type WordsKind = 'text' | 'caption';

function TextOptionsOf({ kind }: Readonly<{ kind: WordsKind }>): JSX.Element {
  const tools = useTextInput();
  const kit = textKit();
  const { selected } = tools;
  const mine = selected.kind === 'text' && !kit.isOverlay(selected.piece) && kit.isCaption(selected.piece.content) === (kind === 'caption');
  return (
    <div className={styles.panel} data-testid={`animate-${kind}-options`}>
      {kind === 'caption' && (
        <div className={styles.addRow}>
          <IconButton
            icon={kit.icons.caption}
            label="Add a caption at the play line: the words light up one by one"
            tone="accent"
            testId="animate-caption-add"
            onClick={() => addCaptionAt(textHost().playSeconds())}
          />
        </div>
      )}
      {mine ? (
        <SelectedTextTools {...tools} />
      ) : (
        <p className={styles.hint}>
          {kind === 'text'
            ? 'Press the plus on the Text row to add a text, or pick a text on the Text lane.'
            : 'Pick a caption on the Text lane to change its words and caption style.'}
        </p>
      )}
    </div>
  );
}

export default function TextOptions(): JSX.Element {
  return <TextOptionsOf kind="text" />;
}

export function CaptionOptions(): JSX.Element {
  return <TextOptionsOf kind="caption" />;
}
