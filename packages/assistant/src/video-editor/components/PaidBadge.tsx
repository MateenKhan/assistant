import type { GateId } from '../account/feature-gates';
import { type PaidMark, usePaidMark } from '../account/paid-mark';
import { type IconProps, Svg } from './icons';
import styles from './PaidBadge.module.css';

const BADGE_ICON_PX = 12;
const BADGE_STROKE_WIDTH = 1.4;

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

const WORDS: Readonly<Record<PaidMark, string>> = {
  crown: 'Included in your plan',
  lock: 'Needs a paid plan',
};

type Props = {
  readonly gate: GateId | null;
  readonly inline?: boolean;
  readonly testId?: string;
};

export function PaidBadge({ gate, ...rest }: Readonly<Props>): JSX.Element | null {
  return gate === null ? null : <GateBadge gate={gate} {...rest} />;
}

function GateBadge({ gate, inline = false, testId }: Readonly<Props & { readonly gate: GateId }>): JSX.Element {
  const mark = usePaidMark(gate);
  const Icon = mark === 'crown' ? IconCrown : IconBadgeLock;
  return (
    <span
      className={inline ? `${styles.badge} ${styles.inline}` : styles.badge}
      data-mark={mark}
      data-testid={testId ?? `paid-badge-${gate}`}
      title={WORDS[mark]}
      aria-label={WORDS[mark]}
      role="img"
    >
      <Icon size={BADGE_ICON_PX} strokeWidth={BADGE_STROKE_WIDTH} />
    </span>
  );
}

export const PAID_BADGE_HOST = styles.host;
