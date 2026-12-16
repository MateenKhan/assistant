import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { passGate, useGateMark } from '../cutting-room/host/account';
import type { EditorGateId, GateMark } from '../cutting-room/host/contract';
import { LOCKED_LINK_REL, LOCKED_LINK_TARGET } from '../cutting-room/host/plan';
import { IconButton } from './IconButton';
import { IconClose, type IconProps, Svg } from './EditorIcons';
import styles from './paid-badge.module.css';
import { layerTarget } from '../mount/editor-root';

const BADGE_ICON_PX = 12;
const BADGE_STROKE_WIDTH = 1.4;
const INCLUDED_WORDS = 'Included in your plan';
const CARD_WORDS = 'Locked feature';
const CLOSE_WORDS = 'Close';

export const LOCK_CARD_GAP_PX = 8;

export function IconCrown(p: IconProps): JSX.Element {
  return (
    <Svg {...p}>
      <path d="M3 12.5 1.5 5l3.5 2.5 3-4.5 3 4.5L14.5 5 13 12.5Z" />
    </Svg>
  );
}

function IconBadgeLock(p: IconProps): JSX.Element {
  return (
    <Svg {...p}>
      <rect x="3" y="7" width="10" height="7" rx="1.5" />
      <path d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2" />
    </Svg>
  );
}

export function asGateId(id: string | undefined): EditorGateId | null {
  return id === undefined ? null : (id as EditorGateId);
}

export function pressGate(gate: EditorGateId, action: () => void): void {
  if (passGate(gate)) action();
}

export function withLockWords(label: string, mark: GateMark): string {
  return mark.locked && mark.tooltip !== null ? `${label}. ${mark.tooltip}` : label;
}

type Props = {
  readonly gate: EditorGateId | null;
  readonly inline?: boolean;
  readonly testId?: string;
  readonly showIncluded?: boolean;
};

export function PaidBadge({ gate, ...rest }: Readonly<Props>): JSX.Element | null {
  return gate === null ? null : <GateBadge gate={gate} {...rest} />;
}

function GateBadge({ gate, inline = false, testId, showIncluded = false }: Readonly<Props & { readonly gate: EditorGateId }>): JSX.Element | null {
  const mark = useGateMark(gate);
  if (!mark.locked && !showIncluded) return null;
  const Icon = mark.locked ? IconBadgeLock : IconCrown;
  const words = mark.tooltip ?? INCLUDED_WORDS;
  return (
    <span
      className={inline ? `${styles.badge} ${styles.inline}` : styles.badge}
      data-mark={mark.locked ? 'lock' : 'crown'}
      data-testid={testId ?? `paid-badge-${gate}`}
      title={words}
      aria-label={words}
      role="img"
    >
      <Icon size={BADGE_ICON_PX} strokeWidth={BADGE_STROKE_WIDTH} />
    </span>
  );
}

export type LockCardPlace = { readonly top?: number; readonly bottom?: number };

export function lockCardPlace(pressTop: number, pressBottom: number, viewportHeight: number, gap: number = LOCK_CARD_GAP_PX): LockCardPlace {
  const roomAbove = pressTop;
  const roomBelow = viewportHeight - pressBottom;
  return roomAbove >= roomBelow ? { bottom: Math.max(gap, viewportHeight - pressTop + gap) } : { top: pressBottom + gap };
}

export function lockCardPlaceOf(pressed: Element | null): LockCardPlace {
  const viewportHeight = window.innerHeight;
  const rect = pressed?.getBoundingClientRect();
  return lockCardPlace(rect?.top ?? viewportHeight, rect?.bottom ?? viewportHeight, viewportHeight);
}

type LockCardProps = {
  readonly mark: GateMark;
  readonly place: LockCardPlace;
  readonly testId: string;
  readonly onClose: () => void;
};

export function LockCard({ mark, place, testId, onClose }: Readonly<LockCardProps>): JSX.Element {
  const cardRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const away = (event: PointerEvent): void => {
      if (!cardRef.current?.contains(event.target as Node)) onClose();
    };
    const escape = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('pointerdown', away);
    window.addEventListener('keydown', escape, true);
    return () => {
      document.removeEventListener('pointerdown', away);
      window.removeEventListener('keydown', escape, true);
    };
  }, [onClose]);
  const words = mark.tooltip ?? '';
  return createPortal(
    <div ref={cardRef} className={styles.card} style={place} role="dialog" aria-label={CARD_WORDS} data-testid={testId}>
      <p className={styles.cardText} data-testid={`${testId}-text`}>
        {mark.href === null ? (
          words
        ) : (
          <a className={styles.cardLink} href={mark.href} target={LOCKED_LINK_TARGET} rel={LOCKED_LINK_REL} data-testid={`${testId}-link`}>
            {words}
          </a>
        )}
      </p>
      <IconButton icon={IconClose} label={CLOSE_WORDS} testId={`${testId}-close`} tooltip={false} onClick={onClose} />
    </div>,
    layerTarget(),
  );
}

export const PAID_BADGE_HOST = styles.host;
