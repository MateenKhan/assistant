import { createContext, useContext, type ReactNode } from 'react';
import styles from './touch-target.module.css';

export const TOUCH_TARGET_CLASS = styles.touchTarget;
export const HIT_PAD_CLASS = styles.hitPad;

const TouchTargetScope = createContext(false);

export function TouchTargets({ children }: Readonly<{ children: ReactNode }>): JSX.Element {
  return <TouchTargetScope.Provider value>{children}</TouchTargetScope.Provider>;
}

export function useTouchTargetClass(): string {
  return useContext(TouchTargetScope) ? TOUCH_TARGET_CLASS : '';
}

export function withTouchTarget(className: string, touchTarget: string): string {
  return touchTarget ? `${className} ${touchTarget}` : className;
}
