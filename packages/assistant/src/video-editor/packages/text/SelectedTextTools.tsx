import { textKit } from './host-port';
import { TextEditTabs } from './TextEditTabs';
import styles from './text.module.css';
import type { TextInput } from './use-text-input';

export function SelectedTextTools({ selected }: Readonly<TextInput>): JSX.Element | null {
  if (selected.kind !== 'text') return null;
  return (
    <div className={styles.panel} data-testid="animate-text-selected" data-piece={selected.itemId}>
      {!textKit().isOverlay(selected.piece) && <TextEditTabs key={selected.itemId} piece={selected.piece} />}
    </div>
  );
}
