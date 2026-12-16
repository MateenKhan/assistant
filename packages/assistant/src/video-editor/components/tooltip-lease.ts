export function opensFor(pointerType: string | undefined | null): boolean {
  return pointerType === 'mouse';
}

export function opensForLongPress(pointerType: string | undefined | null): boolean {
  return !opensFor(pointerType);
}

export const LONG_PRESS_MS = 500;

export const LONG_PRESS_SLOP_PX = 8;

export const LONG_PRESS_CLICK_MS = 1200;

export const POINTER_TYPES: readonly string[] = ['mouse', 'touch', 'pen', ''];

export type LeaseEnd =
  | 'replaced'
  | 'gone'
  | 'moved'
  | 'pressed'
  | 'scrolled'
  | 'dismissed'
  | 'blurred'
  | 'released';

export type LeaseHost = {
  alive: () => boolean;
  frame: () => readonly number[];
  owns: (target: unknown) => boolean;
};

type Lease = {
  host: LeaseHost;
  end: (reason: LeaseEnd) => void;
  frame: readonly number[] | null;
};

export const MOVE_EPS_PX = 1;

let lease: Lease | null = null;

export function leaseHolder(): LeaseHost | null {
  return lease ? lease.host : null;
}

export function holdsLease(end: (reason: LeaseEnd) => void): boolean {
  return lease !== null && lease.end === end;
}

export function grantLease(host: LeaseHost, end: (reason: LeaseEnd) => void): void {
  if (lease && lease.end !== end) revoke('replaced');
  lease = { host, end, frame: null };
}

export function releaseLease(end: (reason: LeaseEnd) => void): void {
  if (lease?.end === end) lease = null;
}

function revoke(reason: LeaseEnd): LeaseEnd {
  const held = lease;
  lease = null;
  if (held) held.end(reason);
  return reason;
}

export function pumpLease(): LeaseEnd | null {
  const held = lease;
  if (!held) return null;
  if (!held.host.alive()) return revoke('gone');
  const frame = held.host.frame();
  if (held.frame === null) {
    held.frame = frame;
  } else if (drifted(held.frame, frame)) {
    return revoke('moved');
  }
  return null;
}

export function pressLease(target: unknown): LeaseEnd | null {
  if (!lease) return null;
  if (lease.host.owns(target)) return null;
  return revoke('pressed');
}

export function signalLease(reason: 'scrolled' | 'dismissed' | 'blurred'): LeaseEnd | null {
  if (!lease) return null;
  return revoke(reason);
}

function drifted(a: readonly number[], b: readonly number[]): boolean {
  if (a.length !== b.length) return true;
  for (let i = 0; i < a.length; i += 1) {
    if (Math.abs(a[i] - b[i]) > MOVE_EPS_PX) return true;
  }
  return false;
}

export const REVOCATIONS: readonly LeaseEnd[] = [
  'replaced',
  'gone',
  'moved',
  'pressed',
  'scrolled',
  'dismissed',
  'blurred',
];

export function resetLeaseForTest(): void {
  lease = null;
}
