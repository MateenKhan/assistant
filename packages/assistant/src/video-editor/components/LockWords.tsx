import type { GateMark } from '../cutting-room/host/contract';
import { LOCKED_LINK_REL, LOCKED_LINK_TARGET } from '../cutting-room/host/plan';
import styles from './paid-badge.module.css';

export function LockWords({ mark, testId }: Readonly<{ mark: GateMark; testId: string }>): JSX.Element {
  const words = mark.tooltip ?? '';
  return mark.href === null ? (
    <>{words}</>
  ) : (
    <a className={styles.cardLink} href={mark.href} target={LOCKED_LINK_TARGET} rel={LOCKED_LINK_REL} data-testid={`${testId}-link`}>
      {words}
    </a>
  );
}
