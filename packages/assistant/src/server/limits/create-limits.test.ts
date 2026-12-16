import { describe, expect, it } from 'vitest';
import type { CallContext } from '../call-gate';
import { createLimits, type LimitsOptions } from './create-limits';
import { UNLIMITED, type PlanRow } from './plans';
import type { LimitStore } from './store';

const PLANS: PlanRow[] = [
  { planId: 'pro', messagesPerDay: 3, monthlyCredits: 10 },
  { planId: 'free', messagesPerDay: 2, monthlyCredits: 0 },
  { planId: 'studio', messagesPerDay: UNLIMITED },
];

const ONE_CREDIT_PER_MILLION = [{ modelId: 'test-model', inputPerMillion: 1, outputPerMillion: 0 }];

function clockAt(iso: string) {
  const clock = { at: new Date(iso) };
  return { clock, now: () => clock.at };
}

function call(overrides: Partial<CallContext>): CallContext {
  return { userId: 'a1', planId: 'free', ownKey: false, provider: 'test', model: 'test-model', ...overrides };
}

function limitsAt(iso: string, extra: Partial<LimitsOptions> = {}) {
  const { clock, now } = clockAt(iso);
  return { clock, limits: createLimits({ plans: PLANS, costs: ONE_CREDIT_PER_MILLION, now, ...extra }) };
}

function credits(count: number) {
  return { inputTokens: count * 1_000_000, outputTokens: 0 };
}

describe('daily limits by scope', () => {
  it('refuses a free plan on the device scope after another account on that device used the allowance', async () => {
    const { limits } = limitsAt('2026-12-16T10:00:00Z');
    const first = call({ userId: 'a1', deviceId: 'd1', ipPrefix: '10.0.1' });
    for (let i = 0; i < 2; i += 1) expect((await limits.beforeCall(first)).allowed).toBe(true);
    const second = call({ userId: 'a2', deviceId: 'd1', ipPrefix: '10.0.9' });
    expect(await limits.beforeCall(second)).toEqual({
      allowed: false,
      code: 'daily_limit',
      scope: 'device',
      resetsAt: '2026-12-17T00:00:00.000Z',
    });
    expect(await limits.beforeCall(call({ userId: 'a2', deviceId: 'd2', ipPrefix: '10.0.9' }))).toEqual({
      allowed: true,
      remaining: 1,
    });
  });

  it('counts a paid plan on the account only', async () => {
    const { limits } = limitsAt('2026-12-16T10:00:00Z');
    const paid = call({ userId: 'p1', planId: 'pro', deviceId: 'd1', ipPrefix: '10.0.1' });
    expect(await limits.beforeCall(paid)).toEqual({ allowed: true, remaining: 2 });
    expect(await limits.beforeCall(paid)).toEqual({ allowed: true, remaining: 1 });
    expect(await limits.beforeCall(paid)).toEqual({ allowed: true, remaining: 0 });
    expect(await limits.beforeCall(paid)).toMatchObject({ allowed: false, code: 'daily_limit', scope: 'account' });
    const otherPaid = call({ userId: 'p2', planId: 'pro', deviceId: 'd1', ipPrefix: '10.0.1' });
    expect(await limits.beforeCall(otherPaid)).toEqual({ allowed: true, remaining: 2 });
    const free = call({ userId: 'f1', deviceId: 'd1', ipPrefix: '10.0.1' });
    expect(await limits.beforeCall(free)).toEqual({ allowed: true, remaining: 1 });
  });

  it('gives the minimum remaining across scopes', async () => {
    const { limits } = limitsAt('2026-12-16T10:00:00Z');
    expect(await limits.beforeCall(call({ userId: 'a1', ipPrefix: '10.0.1' }))).toEqual({ allowed: true, remaining: 1 });
    expect(await limits.beforeCall(call({ userId: 'a2', ipPrefix: '10.0.1' }))).toEqual({ allowed: true, remaining: 0 });
  });

  it('never refuses an own key by the daily limit and charges it nothing', async () => {
    const { limits } = limitsAt('2026-12-16T10:00:00Z');
    const own = call({ userId: 'o1', deviceId: 'd1', ownKey: true });
    for (let i = 0; i < 10; i += 1) {
      expect(await limits.beforeCall(own)).toEqual({ allowed: true, remaining: 'unlimited' });
      expect(await limits.afterCall(own, credits(50))).toEqual({ credits: 0 });
    }
    expect(await limits.beforeCall(call({ userId: 'o1', deviceId: 'd1' }))).toEqual({ allowed: true, remaining: 1 });
  });

  it('gives resetsAt as the next UTC midnight and opens again on the new day', async () => {
    const { clock, limits } = limitsAt('2026-12-31T23:59:59Z');
    const paid = call({ userId: 'p1', planId: 'pro' });
    for (let i = 0; i < 3; i += 1) await limits.beforeCall(paid);
    expect(await limits.beforeCall(paid)).toMatchObject({ allowed: false, resetsAt: '2027-01-01T00:00:00.000Z' });
    clock.at = new Date('2027-01-01T00:00:00Z');
    expect(await limits.beforeCall(paid)).toEqual({ allowed: true, remaining: 2 });
  });

  it('falls back to the lowest plan for an unknown plan id, counted on every scope', async () => {
    const { limits } = limitsAt('2026-12-16T10:00:00Z');
    const unknown = call({ userId: 'u1', planId: 'gold', deviceId: 'd1' });
    expect(await limits.beforeCall(unknown)).toEqual({ allowed: true, remaining: 1 });
    expect(await limits.beforeCall(unknown)).toEqual({ allowed: true, remaining: 0 });
    expect(await limits.beforeCall(call({ userId: 'u2', deviceId: 'd1' }))).toMatchObject({ scope: 'device' });
  });

  it('keeps the unlimited sentinel through JSON', async () => {
    const { limits } = limitsAt('2026-12-16T10:00:00Z');
    const rows = JSON.parse(JSON.stringify(PLANS)) as PlanRow[];
    expect(rows[2]?.messagesPerDay).toBe(UNLIMITED);
    expect(await limits.beforeCall(call({ planId: 'studio' }))).toEqual({ allowed: true, remaining: 'unlimited' });
  });
});

describe('failing closed', () => {
  it('refuses with limits_unavailable when the store throws', async () => {
    const broken: LimitStore = {
      increment: async () => {
        throw new Error('store down');
      },
      read: async () => {
        throw new Error('store down');
      },
    };
    const { limits } = limitsAt('2026-12-16T10:00:00Z', { store: broken });
    expect(await limits.beforeCall(call({}))).toEqual({ allowed: false, code: 'limits_unavailable' });
  });

  it('refuses with limits_unavailable when the store does not answer in time', async () => {
    const silent: LimitStore = {
      increment: () => new Promise<number>(() => undefined),
      read: () => new Promise<number>(() => undefined),
    };
    const { limits } = limitsAt('2026-12-16T10:00:00Z', { store: silent, storeTimeoutMs: 20 });
    expect(await limits.beforeCall(call({}))).toEqual({ allowed: false, code: 'limits_unavailable' });
  });
});

describe('credits wallet', () => {
  it('is off by default', async () => {
    const { limits } = limitsAt('2026-12-16T10:00:00Z');
    expect((await limits.beforeCall(call({ planId: 'free' }))).allowed).toBe(true);
  });

  it('refuses with no_credits when the allowance and bought credits are both empty', async () => {
    const { limits } = limitsAt('2026-12-16T10:00:00Z', { credits: true });
    expect(await limits.beforeCall(call({ planId: 'free' }))).toEqual({
      allowed: false,
      code: 'no_credits',
      scope: 'account',
      resetsAt: '2027-01-01T00:00:00.000Z',
    });
    await limits.addCredits('a1', 1);
    expect((await limits.beforeCall(call({ planId: 'free' }))).allowed).toBe(true);
  });

  it('uses the plan allowance before bought credits', async () => {
    const { limits } = limitsAt('2026-12-16T10:00:00Z', { credits: true });
    const paid = call({ userId: 'p1', planId: 'pro' });
    await limits.addCredits('p1', 5);
    expect(await limits.afterCall(paid, credits(8))).toEqual({ credits: 8 });
    expect(await limits.balance(paid)).toEqual({ allowanceLeft: 2, bought: 5 });
    await limits.afterCall(paid, credits(4));
    expect(await limits.balance(paid)).toEqual({ allowanceLeft: 0, bought: 3 });
  });

  it('keeps bought credits through a cycle reset while the allowance refills', async () => {
    const { clock, limits } = limitsAt('2026-12-16T10:00:00Z', { credits: true });
    const paid = call({ userId: 'p1', planId: 'pro' });
    await limits.addCredits('p1', 5);
    await limits.afterCall(paid, credits(12));
    expect(await limits.balance(paid)).toEqual({ allowanceLeft: 0, bought: 3 });
    clock.at = new Date('2027-01-02T08:00:00Z');
    expect(await limits.balance(paid)).toEqual({ allowanceLeft: 10, bought: 3 });
  });
});

describe('monthly spending cap', () => {
  it('refuses everyone once the month has spent the cap, until the next month', async () => {
    const { clock, limits } = limitsAt('2026-12-16T10:00:00Z', { monthlyCap: 5 });
    const first = call({ userId: 'a1' });
    expect((await limits.beforeCall(first)).allowed).toBe(true);
    await limits.afterCall(first, credits(5));
    const refusal = { allowed: false, code: 'monthly_cap', scope: 'server', resetsAt: '2027-01-01T00:00:00.000Z' };
    expect(await limits.beforeCall(first)).toEqual(refusal);
    expect(await limits.beforeCall(call({ userId: 'a9', planId: 'studio' }))).toEqual(refusal);
    clock.at = new Date('2027-01-01T00:00:00Z');
    expect((await limits.beforeCall(first)).allowed).toBe(true);
  });
});
