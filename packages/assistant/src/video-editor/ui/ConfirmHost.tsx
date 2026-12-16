import { useEffect, useRef } from 'react';
import { useConfirmStore } from './confirm';
import styles from '../styles/kit.module.css';

export function ConfirmHost(): JSX.Element | null {
  const pending = useConfirmStore((s) => s.pending);
  const settle = useConfirmStore((s) => s.settle);
  const registerHost = useConfirmStore((s) => s.registerHost);

  useEffect(() => registerHost(), [registerHost]);

  const acceptRef = useRef<HTMLButtonElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);

  const id = pending?.id;
  const danger = pending?.tone === 'danger';

  useEffect(() => {
    if (id === undefined) return;
    const target = danger ? cancelRef.current : acceptRef.current;
    target?.focus();
  }, [id, danger]);

  useEffect(() => {
    if (id === undefined) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.stopPropagation();
      settle(id, false);
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [id, settle]);

  if (!pending) return null;

  const confirmLabel = pending.confirmLabel ?? 'OK';
  const cancelLabel = pending.cancelLabel ?? 'Cancel';

  return (
    <div
      className={styles.confirmBackdrop}
      data-testid="confirm-backdrop"
      onPointerDown={(event) => {
        if (event.target === event.currentTarget) settle(pending.id, false);
      }}
    >
      <div
        key={pending.id}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={`confirm-title-${pending.id}`}
        data-testid="confirm-dialog"
        data-tone={pending.tone ?? 'normal'}
        className={styles.confirmCard}
      >
        <h2 id={`confirm-title-${pending.id}`} className={styles.confirmTitle} data-testid="confirm-title">
          {pending.title}
        </h2>

        {pending.lines && pending.lines.length > 0 && (
          <div className={styles.confirmBody} data-testid="confirm-body">
            {pending.lines.map((line, index) => (
              <p key={index}>{line}</p>
            ))}
          </div>
        )}

        {pending.detail && pending.detail.length > 0 && (
          <pre className={styles.confirmDetail} data-testid="confirm-detail">
            {pending.detail.join('\n')}
          </pre>
        )}

        <div className={styles.confirmActions} data-testid="confirm-actions">
          <button
            ref={cancelRef}
            type="button"
            className={styles.button}
            data-testid="confirm-cancel"
            onClick={() => settle(pending.id, false)}
          >
            {cancelLabel}
          </button>
          <button
            ref={acceptRef}
            type="button"
            className={`${styles.button} ${danger ? styles.confirmDanger : styles.confirmPrimary}`}
            data-testid="confirm-accept"
            onClick={() => settle(pending.id, true)}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
