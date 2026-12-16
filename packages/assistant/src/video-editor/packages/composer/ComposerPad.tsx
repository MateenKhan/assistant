import type { CSSProperties, PointerEvent, ReactNode } from 'react';
import styles from './composer.module.css';
import { PAD_KEYS } from './composer-ui';
import { IconFavourite } from './instrument-icons';

const CORNER_STAR_SIZE_PX = 12;
const CHOOSING_STAR_SIZE_PX = 36;

export type KeyColour = 'white' | 'black';

export type PadFace = {
  readonly name: string;
  readonly label: string;
  readonly style: CSSProperties;
  readonly empty: boolean;
  readonly favourite: boolean;
  readonly picked?: boolean;
  readonly inKey?: boolean;
  readonly keyColour?: KeyColour;
  readonly source?: string;
  readonly disabled?: boolean;
};

export type PadStar = 'none' | 'corner' | 'choosing';

export type PadHandlers = {
  readonly onDown: (event: PointerEvent<HTMLDivElement>) => void;
  readonly onUp: (event: PointerEvent<HTMLDivElement>) => void;
  readonly onLift: (event: PointerEvent<HTMLDivElement>) => void;
};

type Props = Readonly<{ pad: number; face: PadFace; star: PadStar; handlers: PadHandlers; children?: ReactNode }>;

function flag(value: boolean | undefined): 'true' | 'false' | undefined {
  if (value === undefined) return undefined;
  return value ? 'true' : 'false';
}

export function ComposerPad({ pad, face, star, handlers, children }: Props): JSX.Element {
  return (
    <div
      role="button"
      tabIndex={-1}
      className={styles.pad}
      data-composer-pad={pad}
      data-testid={`composer-pad-${pad}`}
      data-empty={flag(face.empty)}
      data-picked={flag(face.picked)}
      data-favourite={flag(face.favourite)}
      data-in-key={flag(face.inKey)}
      data-key={face.keyColour}
      data-source-instrument={face.source}
      aria-label={face.label}
      aria-disabled={face.disabled ? true : undefined}
      style={face.style}
      onPointerDown={handlers.onDown}
      onPointerUp={handlers.onUp}
      onPointerCancel={handlers.onLift}
      onLostPointerCapture={handlers.onLift}
    >
      <span className={styles.padName}>{face.name}</span>
      <span className={styles.padKey}>{PAD_KEYS[pad].toUpperCase()}</span>
      {star === 'corner' && face.favourite && (
        <IconFavourite size={CORNER_STAR_SIZE_PX} className={styles.padStar} data-testid={`composer-pad-star-${pad}`} />
      )}
      {star === 'choosing' && (
        <IconFavourite
          size={CHOOSING_STAR_SIZE_PX}
          className={styles.padMark}
          data-on={flag(face.favourite)}
          data-testid={`composer-pad-mark-${pad}`}
        />
      )}
      {children}
    </div>
  );
}
