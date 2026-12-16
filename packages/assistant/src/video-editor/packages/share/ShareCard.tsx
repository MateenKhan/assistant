import type { CSSProperties, ReactNode } from 'react';
import { type SharedItem, type ShareRefusal, shareHost } from './host-port';
import styles from './share.module.css';
import { useDialogKeys } from './use-dialog-keys';

export type ShareAnchor = { readonly top: number; readonly bottom: number; readonly right: number };

const HALF = 2;
const PIXELS = 'px';

function anchorStyle(anchor: ShareAnchor | null): CSSProperties | undefined {
  if (!anchor) return undefined;
  return {
    '--share-anchor-top': `${anchor.top}${PIXELS}`,
    '--share-anchor-bottom': `${anchor.bottom}${PIXELS}`,
    '--share-anchor-right': `${anchor.right}${PIXELS}`,
  } as CSSProperties;
}

function anchorSide(anchor: ShareAnchor | null): 'above' | 'below' | 'centre' {
  if (!anchor) return 'centre';
  return anchor.top > window.innerHeight / HALF ? 'above' : 'below';
}

export function RefusalLine({ refusal }: Readonly<{ refusal: ShareRefusal }>): JSX.Element {
  const host = shareHost();
  const { IconButton, icons } = host.parts();
  const fix = refusal.kind === 'needs-username' ? host.usernameSetup() : null;
  return (
    <div className={styles.row}>
      <p className={styles.words} role="alert" data-testid="share-pop-error" data-reason={refusal.kind}>
        {refusal.message}
      </p>
      {fix && (
        <IconButton icon={icons.profile} label="Choose a username on your profile" tone="accent" testId="share-pop-profile" onClick={fix} />
      )}
    </div>
  );
}

type CardProps = {
  readonly item: SharedItem;
  readonly anchor: ShareAnchor | null;
  readonly onClose: () => void;
  readonly marks: { readonly [name: `data-${string}`]: string | undefined };
  readonly children: ReactNode;
};

export function ShareCard({ item, anchor, onClose, marks, children }: CardProps): JSX.Element {
  const { IconButton, icons } = shareHost().parts();
  const dialogRef = useDialogKeys(onClose);
  return (
    <div
      className={styles.layer}
      data-testid="share-pop-layer"
      onPointerDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <dialog
        open
        ref={dialogRef}
        tabIndex={-1}
        className={styles.card}
        style={anchorStyle(anchor)}
        aria-modal="true"
        aria-label={`Share “${item.name}”`}
        data-testid="share-pop"
        data-side={anchorSide(anchor)}
        {...marks}
      >
        <header className={styles.head}>
          <h2 className={styles.title}>Share “{item.name}”</h2>
          <IconButton icon={icons.close} label="Close" testId="share-pop-close" onClick={onClose} />
        </header>
        {children}
      </dialog>
    </div>
  );
}
