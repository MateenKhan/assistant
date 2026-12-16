import type { GroundingSettings } from './grounding-settings';

export const MAX_IDENTITIES = 10_000;

const BURST_WINDOW_MS = 60_000;

export type Admission = 'ok' | 'repeat' | 'burst';

export type IdentityFields = { userId?: string; ipPrefix?: string; deviceId?: string };

type Remembered = { last: string; lastAt: number; times: number[] };

export interface QuestionMemory {
  admit(identity: string, question: string, now: number): Admission;
  readonly size: number;
}

export function identityKey(identity: IdentityFields | null): string | null {
  if (identity?.userId) return `user:${identity.userId}`;
  if (identity?.ipPrefix) return `ip:${identity.ipPrefix}`;
  if (identity?.deviceId) return `device:${identity.deviceId}`;
  return null;
}

export function createQuestionMemory(settings: Pick<GroundingSettings, 'repeatWindowMs' | 'burstPerMinute'>): QuestionMemory {
  const seen = new Map<string, Remembered>();
  return {
    admit(identity, question, now) {
      const known = seen.get(identity);
      if (known && known.last === question && now - known.lastAt < settings.repeatWindowMs) return 'repeat';
      const times = (known?.times ?? []).filter((at) => now - at < BURST_WINDOW_MS);
      if (times.length >= settings.burstPerMinute) return 'burst';
      times.push(now);
      seen.delete(identity);
      seen.set(identity, { last: question, lastAt: now, times });
      if (seen.size > MAX_IDENTITIES) {
        const oldest = seen.keys().next();
        if (!oldest.done) seen.delete(oldest.value);
      }
      return 'ok';
    },
    get size() {
      return seen.size;
    },
  };
}
