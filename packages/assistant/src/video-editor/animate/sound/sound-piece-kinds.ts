import type { ComponentType } from 'react';
import type { Equaliser } from '../legacy/cutting-room/equaliser/equaliser';

export type FadeEdge = 'in' | 'out';

export type PieceBarsProps = Readonly<{ id: string; widthPx: number }>;

export type SoundPieceFacts = {
  readonly id: string;
  readonly name: string;
  readonly startMs: number;
  readonly lengthMs: number;
  readonly volume?: number;
  readonly volumeMost?: number;
  readonly fadeInMs?: number;
  readonly fadeOutMs?: number;
  readonly fadeMostMs?: number;
  readonly equaliser?: Equaliser;
  readonly muted?: boolean;
  readonly solo?: boolean;
};

export type ClipboardHandler = {
  readonly copy: (id: string) => unknown;
  readonly paste: (payload: unknown, atMs: number) => string | null;
  readonly remove: (id: string) => void;
};

export type TrimGrip = {
  readonly startMs: number;
  readonly lengthMs: number;
  readonly trimBy: (deltaMs: number) => void;
};

export type SoundPieceFeatures = {
  readonly volume?: (id: string, volume: number) => void;
  readonly volumeLine?: (id: string | null) => void;
  readonly fades?: (id: string, edge: FadeEdge, fadeMs: number) => void;
  readonly trimStart?: (id: string) => TrimGrip | null;
  readonly trimEnd?: (id: string) => TrimGrip | null;
  readonly equaliser?: (id: string, equaliser: Equaliser) => void;
  readonly noise?: (id: string, strength: number | null) => void;
  readonly silences?: true;
  readonly drums?: true;
  readonly punch?: true;
  readonly clipboard?: ClipboardHandler;
  readonly split?: (id: string, atMs: number) => void;
  readonly mute?: (id: string, muted: boolean) => void;
  readonly remove?: (id: string) => void;
  readonly solo?: (id: string, solo: boolean) => void;
  readonly bars?: ComponentType<PieceBarsProps>;
};

export type SoundPieceKind<R extends object = object> = {
  readonly name: string;
  readonly subscribe: (listener: () => void) => () => void;
  readonly selectedId: () => string | null;
  readonly fallbackId?: () => string | null;
  readonly select: (id: string) => void;
  readonly clear: () => void;
  readonly recordOf: (id: string) => R | null;
  readonly factsOf: (record: R) => SoundPieceFacts;
  readonly features: SoundPieceFeatures;
};

const kinds: SoundPieceKind[] = [];

export function addSoundPieceKind<R extends object>(kind: SoundPieceKind<R>): void {
  const erased = kind as unknown as SoundPieceKind;
  const at = kinds.findIndex((one) => one.name === kind.name);
  if (at >= 0) kinds[at] = erased;
  else kinds.push(erased);
}

export function removeSoundPieceKind(name: string): void {
  const at = kinds.findIndex((one) => one.name === name);
  if (at >= 0) kinds.splice(at, 1);
}

export function soundPieceKinds(): readonly SoundPieceKind[] {
  return kinds;
}

export function soundPieceKindNamed(name: string): SoundPieceKind | undefined {
  return kinds.find((one) => one.name === name);
}
