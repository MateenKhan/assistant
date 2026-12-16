import type { ReactNode } from 'react';
import styles from '../styles/app.module.css';

export function ToggleRow({ children, testId }: Readonly<{ children: ReactNode; testId?: string }>): JSX.Element {
  return (
    <div className={styles.toggleRow} data-testid={testId}>
      {children}
    </div>
  );
}

export function ToggleChip({
  label,
  pressed,
  testId,
  disabled,
  onClick,
}: Readonly<{
  label: ReactNode;
  pressed?: boolean;
  testId?: string;
  disabled?: boolean;
  onClick: () => void;
}>): JSX.Element {
  return (
    <button
      type="button"
      className={styles.toggle}
      data-testid={testId}
      aria-pressed={pressed}
      disabled={disabled}
      onClick={onClick}
    >
      {label}
    </button>
  );
}
