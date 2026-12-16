import { IconLock } from './EditorIcons';

type LockMarkProps = { className?: string; testId?: string };

const LOCK_STROKE_WIDTH = 1.8;

export function LockMark({ className, testId }: Readonly<LockMarkProps>): JSX.Element {
  return <IconLock className={className} data-testid={testId} width={undefined} height={undefined} fill="none" stroke="currentColor" strokeWidth={LOCK_STROKE_WIDTH} />;
}
