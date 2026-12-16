import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { IconButton } from '../host/button';
import { IconClose, IconTick } from '../host/icons';
import styles from './name-field.module.css';

type Props = { readonly value: string; readonly label: string; readonly testId: string; readonly onKeep: (name: string) => void; readonly onCancel: () => void };

export function NameField({ value, label, testId, onKeep, onCancel }: Readonly<Props>): JSX.Element {
  const [typed, setTyped] = useState(value);
  const fieldRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    fieldRef.current?.focus();
    fieldRef.current?.select();
  }, []);
  const keep = () => onKeep(typed);
  const onKey = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') keep();
    if (event.key !== 'Escape') return;
    event.stopPropagation();
    onCancel();
  };
  return (
    <span className={styles.field}>
      <input ref={fieldRef} className={styles.input} type="text" value={typed} aria-label={label} data-testid={testId} enterKeyHint="done" onChange={(event) => setTyped(event.target.value)} onKeyDown={onKey} />
      <IconButton icon={IconTick} label="Keep this name" tone="accent" testId={`${testId}-tick`} onClick={keep} />
      <IconButton icon={IconClose} label="Leave the name as it was" testId={`${testId}-cancel`} onClick={onCancel} />
    </span>
  );
}
