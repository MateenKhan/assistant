import { describe, expect, it } from 'vitest';
import { GROUNDING_DEFAULTS } from './grounding-settings';
import { MAX_IDENTITIES, createQuestionMemory, identityKey } from './question-memory';

describe('question memory', () => {
  it('forgets the oldest identities past the bound', () => {
    const memory = createQuestionMemory(GROUNDING_DEFAULTS);
    for (let n = 0; n <= MAX_IDENTITIES; n += 1) memory.admit(`user:${n}`, 'q', 0);
    expect(MAX_IDENTITIES).toBe(10_000);
    expect(memory.size).toBe(MAX_IDENTITIES);
    expect(memory.admit('user:0', 'q', 1)).toBe('ok');
    expect(memory.admit(`user:${MAX_IDENTITIES}`, 'q', 1)).toBe('repeat');
  });

  it('counts a rolling minute, so a slot frees once the oldest question is a minute old', () => {
    const memory = createQuestionMemory(GROUNDING_DEFAULTS);
    for (let n = 0; n < 5; n += 1) expect(memory.admit('user:a', `q${n}`, n * 1000)).toBe('ok');
    expect(memory.admit('user:a', 'q5', 30_000)).toBe('burst');
    expect(memory.admit('user:a', 'q6', 60_001)).toBe('ok');
  });

  it('keys an identity by user, then address, then device', () => {
    expect(identityKey({ userId: 'u', ipPrefix: '1.2.3', deviceId: 'd' })).toBe('user:u');
    expect(identityKey({ userId: '', ipPrefix: '1.2.3', deviceId: 'd' })).toBe('ip:1.2.3');
    expect(identityKey({ userId: '', deviceId: 'd' })).toBe('device:d');
    expect(identityKey(null)).toBeNull();
  });
});
