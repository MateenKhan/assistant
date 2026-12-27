import { describe, expect, it, vi } from 'vitest';
import { createChatGPTPlan } from './index';
import { planBody } from './responses';

describe('local ChatGPT plan', () => {
  it('requires explicit opt-in and a loopback app', () => {
    const options = { appName: 'Test app', origin: 'http://127.0.0.1:5300' };
    expect(() => createChatGPTPlan(options)).toThrow(/disabled/);
    expect(() => createChatGPTPlan({ ...options, enabled: true, origin: 'https://test.invalid' })).toThrow(/loopback/);
  });

  it('never spends credits on a missing session or an unrelated origin', async () => {
    const plan = createChatGPTPlan({
      appName: 'Test app', origin: 'http://127.0.0.1:5300', enabled: true,
      store: { read: async () => undefined, write: vi.fn() },
    });
    const handler = plan.chat({ clientId: 'unknown', model: 'example', chatAccess: 'everyone' });
    const ask = (origin: string) => handler(new Request('http://127.0.0.1:5300/chat', {
      method: 'POST', headers: { origin, 'content-type': 'application/json' },
      body: JSON.stringify({ messages: [{ role: 'user', content: 'Hello' }] }),
    }));
    expect((await ask('https://other.invalid')).status).toBe(403);
    expect((await ask('http://127.0.0.1:5300')).status).toBe(401);
  });

  it('uses only streaming plan fields and namespaces card tools', () => {
    const tool = { name: 'show_cards', type: 'function', parameters: { type: 'object' } };
    const user = { role: 'user', content: 'Hi' };
    expect(planBody({ model: 'example', store: true, input: [{ role: 'system', content: 'rules' }, user],
      temperature: 0.5, max_output_tokens: 200, tools: [tool] })).toEqual({
      model: 'example', input: [user], instructions: 'rules', store: false, stream: true,
      tools: [expect.objectContaining({ type: 'namespace', tools: [tool] })],
    });
    expect(() => planBody({ input: [user], tools: [{ type: 'web_search' }] })).toThrow();
  });
});
