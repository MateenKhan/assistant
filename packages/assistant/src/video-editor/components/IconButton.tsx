import type { ReactNode } from 'react';
import styles from '../styles/kit.module.css';
import { HIT_PAD_CLASS, useTouchTargetClass, withTouchTarget } from '../ui/TouchTargets';
import { hueStyle } from './icon-hue';
import type { IconProps } from './EditorIcons';
import { LockMark } from './LockMark';
import { useRipple } from './Ripple';
import { PREFER_CENTRED, Tooltip, useTooltip } from './Tooltip';

export type ButtonTone = 'neutral' | 'accent' | 'danger' | 'muted' | 'make' | 'money';

export function IconButton({
  icon: Icon,
  label,
  tone = 'neutral',
  testId,
  pressed,
  disabled,
  explainOnPress = false,
  side = 'bottom',
  tooltip = true,
  caption,
  badge,
  locked = false,
  ripple = false,
  hitPad = false,
  hue,
  data,
  onClick,
}: Readonly<{
  icon?: (props: IconProps) => JSX.Element;
  label: ReactNode;
  tone?: ButtonTone;
  testId?: string;
  pressed?: boolean;
  disabled?: boolean;
  explainOnPress?: boolean;
  side?: 'top' | 'bottom';
  tooltip?: boolean;
  caption?: string;
  badge?: string;
  locked?: boolean;
  ripple?: boolean;
  hitPad?: boolean;
  hue?: string;
  data?: Record<string, string>;
  onClick?: () => void;
}>) {
  const text = typeof label === 'string' ? label : undefined;
  const className = withTouchTarget(withTouchTarget(styles.iconBtn, hitPad ? HIT_PAD_CLASS : ''), useTouchTargetClass());
  const { host, tipRef } = useTooltip({ className, side, prefer: PREFER_CENTRED });
  const { onPointerDown, layer } = useRipple();

  return (
    <button
      type="button"
      {...(tooltip ? host : { className })}
      onPointerDown={ripple && !disabled ? onPointerDown : undefined}
      data-testid={testId}
      data-tone={tone}
      data-hue={hue === undefined ? undefined : ''}
      style={hue === undefined ? undefined : hueStyle(hue)}
      aria-label={text}
      aria-pressed={pressed}
      disabled={disabled && !explainOnPress}
      aria-disabled={disabled}
      {...(data ?? {})}
      onClick={onClick}
    >
      {Icon && <Icon />}
      {locked && <LockMark className={styles.iconBtnLock} testId={testId ? `${testId}-lock` : undefined} />}
      {caption && (
        <span className={styles.iconBtnCaption} aria-hidden="true">
          {caption}
        </span>
      )}
      {badge && (
        <span className={styles.iconBtnBadge} data-testid={testId ? `${testId}-badge` : undefined} aria-hidden="true">
          {badge}
        </span>
      )}
      {ripple && layer}
      {tooltip && (
        <Tooltip ref={tipRef} className={styles.iconBtnTip}>
          {label}
        </Tooltip>
      )}
    </button>
  );
}
