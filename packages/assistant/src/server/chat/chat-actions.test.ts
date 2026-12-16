import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TEST_ROWS } from '../../actions/test-rows';
import { PROVIDER_KEY_NAMES } from '../env';
import { createFakeProvider, type FakeScript } from '../testing/fake-provider';
import { createChatHandler, type ChatHandlerOptions } from './create-chat-handler';
import type { ChatEvent } from './events';

const PLANTED = ['sk', 'ant', 'planted', 'actions', 'q8w7e6'].join('-');

function post(): Request {
  return new Request('http://test.invalid/chat', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ messages: [{ role: 'user', content: 'make it wider' }] }),
  });
}

async function eventsOf(script: FakeScript, extra: Partial<ChatHandlerOptions> = {}): Promise<ChatEvent[]> {
  const fake = createFakeProvider({ id: 'a', keyName: 'ANTHROPIC_API_KEY', script });
  const handler = createChatHandler({ chain: [{ provider: 'a' }], providers: [fake], chatAccess: 'everyone', log: () => undefined, ...extra });
  const response = await handler(post());
  expect(response.status).toBe(200);
  const text = await response.text();
  expect(text).not.toContain(PLANTED);
  return text
    .split('\n\n')
    .filter((chunk) => chunk.trim() !== '')
    .map((chunk) => JSON.parse(chunk.replace(/^data: /, '')) as ChatEvent);
}

const WIDER: FakeScript = {
  kind: 'tools',
  chunks: ['Making it wider.'],
  calls: [
    { toolName: 'set_width', input: { width: 2400 }, toolCallId: 'w1' },
    { toolName: 'note_assumptions', input: { assumptions: ['Keeps its depth'], openQuestions: [] }, toolCallId: 'n1' },
  ],
};

beforeEach(() => {
  for (const name of PROVIDER_KEY_NAMES) vi.stubEnv(name, '');
  vi.stubEnv('ANTHROPIC_API_KEY', PLANTED);
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('chat handler with actions', () => {
  it('turns the model tool calls into one proposal event before done', async () => {
    const events = await eventsOf(WIDER, { actions: { rows: TEST_ROWS } });
    const proposals = events.filter((event) => event.type === 'proposal');
    expect(proposals).toHaveLength(1);
    const proposal = proposals[0]!.type === 'proposal' ? proposals[0]!.proposal : null;
    expect(proposal?.changes).toEqual([{ id: 'w1', action: 'set_width', args: { width: 2400 }, label: 'Width to 2400 mm', after: '2400 mm' }]);
    expect(proposal?.assumptions).toEqual(['Keeps its depth']);
    expect(proposal?.understoodWithoutAI).toBe(false);
    expect(events.map((event) => event.type).slice(-3)).toEqual(['proposal', 'usage', 'done']);
  });

  it('refuses an unknown action in plain words and proposes nothing', async () => {
    const script: FakeScript = { kind: 'tools', calls: [{ toolName: 'paint_it_gold', input: {}, toolCallId: 'x1' }] };
    const events = await eventsOf(script, { actions: { rows: TEST_ROWS } });
    expect(events.some((event) => event.type === 'proposal')).toBe(false);
    const refused = events.filter((event) => event.type === 'refused');
    expect(refused).toEqual([{ type: 'refused', refusals: ['"paint_it_gold" is not an action this app offers'] }]);
  });

  it('refuses an out-of-range value naming the field', async () => {
    const script: FakeScript = { kind: 'tools', calls: [{ toolName: 'set_width', input: { width: 9000 }, toolCallId: 'w9' }] };
    const events = await eventsOf(script, { actions: { rows: TEST_ROWS } });
    const refused = events.find((event) => event.type === 'refused');
    expect(refused?.type === 'refused' ? refused.refusals[0] : '').toMatch(/^set_width: width must be/);
  });

  it('sends no proposal event when actions are not given', async () => {
    const events = await eventsOf(WIDER);
    expect(events.some((event) => event.type === 'proposal' || event.type === 'refused')).toBe(false);
    expect(events.at(-1)).toEqual({ type: 'done' });
  });

  it('adds the actions section to the system prompt only when actions are given', async () => {
    const seen: string[] = [];
    const fake = createFakeProvider({ id: 'a', keyName: 'ANTHROPIC_API_KEY', script: { kind: 'text', chunks: ['ok'] } });
    const spy = { ...fake, create: (modelId: string, key: string) => {
      const model = fake.create(modelId, key) as { doStream: (options: { prompt: { role: string; content: unknown }[] }) => unknown };
      const original = model.doStream.bind(model);
      model.doStream = (options) => {
        seen.push(JSON.stringify(options.prompt.find((message) => message.role === 'system')?.content ?? ''));
        return original(options);
      };
      return model as never;
    } };
    const base = { chain: [{ provider: 'a' }], providers: [spy], chatAccess: 'everyone', log: () => undefined } as const;
    await (await createChatHandler({ ...base, actions: { rows: TEST_ROWS } })(post())).text();
    await (await createChatHandler(base)(post())).text();
    expect(seen).toHaveLength(2);
    expect(seen[0]).toContain('set_width');
    expect(seen[0]).toContain('## Actions');
    expect(seen[1]).not.toBe('""');
    expect(seen[1]).not.toContain('set_width');
    expect(seen[1]).not.toContain('## Actions');
  });
});
