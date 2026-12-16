import { afterEach, describe, expect, it, vi } from 'vitest';
import { PROVIDER_KEY_NAMES, providerKeysSet } from './env';

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('provider keys', () => {
  it('names which keys are set and never returns a value', () => {
    for (const name of PROVIDER_KEY_NAMES) vi.stubEnv(name, '');
    vi.stubEnv('ANTHROPIC_API_KEY', 'planted-test-value');
    vi.stubEnv('OPENAI_API_KEY', '   ');
    const set = providerKeysSet();
    expect(set).toEqual(['ANTHROPIC_API_KEY']);
    expect(JSON.stringify(set)).not.toContain('planted-test-value');
  });

  it('reports none when no key is set', () => {
    for (const name of PROVIDER_KEY_NAMES) vi.stubEnv(name, '');
    expect(providerKeysSet()).toEqual([]);
  });
});
