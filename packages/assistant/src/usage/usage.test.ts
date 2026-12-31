import { describe, expect, it } from 'vitest';
import { createVisitor, createVisitorReader, estimateAllowance, grantOnce, priceUsage, creditsFor } from './index';

const rates = [
  { provider: 'one', model: 'basic', inputUsdPerMillion: 0.1, outputUsdPerMillion: 0.5 },
  { provider: 'two', model: 'basic', inputUsdPerMillion: 0.2, outputUsdPerMillion: 1 },
];
const settings = { rates, currencies: { INR: 86, USD: 1 }, inputSharePercent: 90, tokensPerCredit: 2 };
const choice = { provider: 'one', model: 'basic', currency: 'INR' };

describe('usage', () => {
  it('selects the model and currency and rounds only after estimating tokens', () => {
    expect(estimateAllowance(settings, choice, 1)).toEqual({ tokens: 83056, credits: 41528 });
    expect(estimateAllowance(settings, { ...choice, provider: 'two' }, 1).credits).toBe(20764);
    expect(estimateAllowance(settings, { ...choice, currency: 'USD' }, 1).tokens).toBe(7142857);
    expect(creditsFor(5, 2)).toBe(2.5);
    expect(priceUsage(settings, choice, { inputTokens: 24223, outputTokens: 956 })).toBeCloseTo(0.2494258, 8);
    expect(() => estimateAllowance(settings, { ...choice, model: 'unknown' }, 1)).toThrow();
    expect(() => estimateAllowance(settings, { ...choice, currency: 'EUR' }, 1)).toThrow();
    expect(() => estimateAllowance(settings, choice, -1)).toThrow();
    expect(() => creditsFor(10, 0)).toThrow();
  });

  it('requires a server condition and a durable, unique claim per scope', async () => {
    const issued = new Set<string>();
    const save = async ({ ref }: { ref: string }) => {
      if (issued.has(ref)) return false;
      issued.add(ref);
      return true;
    };
    const rule = { id: 'verified', amount: 1, when: (ok: boolean) => ok };
    expect(await grantOnce(rule, false, 'abc', save)).toBe(false);
    expect(await Promise.all([grantOnce(rule, true, 'abc', save), grantOnce(rule, true, 'abc', save)])).toEqual([true, false]);
    expect(await grantOnce({ ...rule, id: 'welcome' }, true, 'abc', save)).toBe(true);
    expect([...issued]).toEqual(['verified:abc', 'welcome:abc']);
  });

  it('defaults off and preserves a configured identifier across requests', async () => {
    expect(await createVisitor().headers()).toEqual({});
    const id = 'a'.repeat(32);
    const options = { enabled: true, browserHeader: 'x-site-browser', deviceHeader: 'x-site-device', storageKey: 'example', fingerprint: true };
    const visitor = createVisitor(options);
    expect(visitor.browserId({ getItem: () => id, setItem: () => undefined })).toBe(id);
    const headers = new Headers(await visitor.headers());
    const reader = createVisitorReader(options);
    const tag = reader.deviceTagOf(headers);
    expect(reader.deviceFrom(tag ?? undefined, '192.0.2.13')).toMatchObject({ network: '192.0.2', hardware: expect.stringMatching(/^[a-f0-9]{64}$/) });
    headers.set(options.deviceHeader, 'invalid');
    expect(reader.deviceTagOf(headers)).toBeNull();
    expect(reader.deviceFrom(tag + '~extra', '192.0.2.13')).toBeNull();
    const blocked = { getItem: () => { throw Error(); }, setItem: () => undefined };
    expect(visitor.browserId(blocked)).toBe(visitor.browserId(blocked));
    expect(await createVisitor({enabled: true}).headers()).not.toHaveProperty('x-assistant-device');
  });
});
