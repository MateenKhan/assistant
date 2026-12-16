import { type FocusEvent, type KeyboardEvent, type MouseEvent, type ReactNode, useCallback, useEffect, useId, useRef, useState } from 'react';
import type { GateMark } from '../cutting-room/host/contract';
import { LockWords } from './LockWords';
import { LockCard, type LockCardPlace, lockCardPlaceOf } from './PaidBadge';
import { usePhoneLayout } from './tree/coarse-pointer';
import styles from './paid-badge.module.css';

const TIP_LINGER_MS = 200;

type Props = {
  readonly mark: GateMark;
  readonly testId: string;
  readonly className?: string;
  readonly children: ReactNode;
};

export function LockSpot({ mark, testId, className, children }: Readonly<Props>): JSX.Element {
  const phone = usePhoneLayout();
  const hostRef = useRef<HTMLSpanElement>(null);
  const timer = useRef<number | undefined>(undefined);
  const dismissed = useRef(false);
  const tipId = useId();
  const [tip, setTip] = useState(false);
  const [place, setPlace] = useState<LockCardPlace | null>(null);
  const hostClass = className ? `${styles.host} ${className}` : styles.host;
  const stay = useCallback(() => {
    window.clearTimeout(timer.current);
    timer.current = undefined;
  }, []);
  const show = useCallback(() => {
    stay();
    setTip(true);
  }, [stay]);
  const hide = useCallback(() => {
    stay();
    setTip(false);
  }, [stay]);
  const dismiss = useCallback(() => {
    dismissed.current = true;
    hide();
  }, [hide]);
  const linger = useCallback(() => {
    stay();
    timer.current = window.setTimeout(() => setTip(false), TIP_LINGER_MS);
  }, [stay]);
  const closeCard = useCallback(() => setPlace(null), []);
  useEffect(() => stay, [stay]);
  useEffect(() => {
    if (!tip) return undefined;
    const escape = (event: globalThis.KeyboardEvent): void => {
      if (event.key === 'Escape') dismiss();
    };
    window.addEventListener('keydown', escape, true);
    return () => window.removeEventListener('keydown', escape, true);
  }, [tip, dismiss]);
  if (!mark.locked) {
    return (
      <span className={hostClass} data-testid={testId}>
        {children}
      </span>
    );
  }
  const pressOnPhone = (event: MouseEvent<HTMLSpanElement>): void => {
    if (!phone || place !== null || (event.target as Element).closest('a')) return;
    event.preventDefault();
    event.stopPropagation();
    setPlace(lockCardPlaceOf(hostRef.current));
  };
  const leaveFocus = (event: FocusEvent<HTMLSpanElement>): void => {
    if (!hostRef.current?.contains(event.relatedTarget as Node | null)) hide();
  };
  const escapeKey = (event: KeyboardEvent<HTMLSpanElement>): void => {
    if (event.key === 'Escape') dismiss();
  };
  const pointerIn = (): void => {
    if (!dismissed.current) show();
  };
  const pointerOut = (): void => {
    dismissed.current = false;
    linger();
  };
  const focusIn = (): void => {
    dismissed.current = false;
    show();
  };
  return (
    <span
      ref={hostRef}
      className={hostClass}
      data-locked="true"
      data-testid={testId}
      aria-describedby={tip ? tipId : undefined}
      onPointerEnter={(event) => event.pointerType === 'mouse' && !phone && pointerIn()}
      onPointerLeave={(event) => event.pointerType === 'mouse' && pointerOut()}
      onFocus={() => !phone && focusIn()}
      onBlur={leaveFocus}
      onKeyDown={escapeKey}
      onClickCapture={pressOnPhone}
    >
      {children}
      {tip && !phone && (
        <span id={tipId} role="tooltip" className={styles.tip} data-testid={`${testId}-tip`} onPointerEnter={stay} onPointerLeave={linger}>
          <span className={styles.tipCard}>
            <LockWords mark={mark} testId={`${testId}-tip`} />
          </span>
        </span>
      )}
      {place !== null && <LockCard mark={mark} place={place} testId={`${testId}-card`} onClose={closeCard} />}
    </span>
  );
}
