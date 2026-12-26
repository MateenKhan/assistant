import { IDBFactory } from 'fake-indexeddb';
import { describe, expect, it } from 'vitest';
import type { ActionRow } from '../../actions/action-types';
import { createBrowserModels } from './browser-models';
import type { ChatEvent, ChatMessage, SendOptions } from './chat-transport';
import { createKeyVault } from './key-vault';
import { createOwnKeyTransport, type OwnKeyTransportSettings, type StreamPart, type StreamRequest } from './own-key-transport';
import type { ProviderId } from './providers';

const PNG = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
const PHOTO = { name: 'room.png', type: 'image/png', size: PNG.length, data: '', blob: new Blob([PNG], { type: 'image/png' }) };
const CLIP = { name: 'room.mov', type: 'video/quicktime', size: 4, data: '', blob: new Blob([new Uint8Array(4)], { type: 'video/quicktime' }) };

const WALLS: ActionRow = {
  name: 'draw_room',
  description: 'Draw a room.',
  parameters: { type: 'object', properties: { width: { type: 'number', minimum: 1 } }, required: ['width'], additionalProperties: false },
  label: (args) => `Room ${String(args.width)} mm wide`,
};

type Setup = {
  provider?: ProviderId;
  model?: string;
  parts?: StreamPart[];
  settings?: OwnKeyTransportSettings;
  fetch?: typeof globalThis.fetch;
};

async function ask(messages: ChatMessage[], setup: Setup = {}, options: SendOptions = {}): Promise<{ events: ChatEvent[]; requests: StreamRequest[] }> {
  const provider = setup.provider ?? 'google';
  const vault = createKeyVault({ indexedDB: new IDBFactory(), databaseName: 'own-key-files' });
  await vault.setKey(provider, 'planted-key-value');
  if (setup.model) await vault.setPreferredModel(provider, setup.model);
  const requests: StreamRequest[] = [];
  const transport = createOwnKeyTransport(createBrowserModels(vault, setup.fetch ? { fetch: setup.fetch } : {}), {
    async *run(request) {
      requests.push(request);
      yield* setup.parts ?? [{ type: 'text', delta: 'A room.' }];
    },
    ...setup.settings,
  });
  const events: ChatEvent[] = [];
  for await (const event of transport.send(messages, options)) events.push(event);
  return { events, requests };
}

const question = (files: ChatMessage['files'], content = 'How wide is it?'): ChatMessage => ({ role: 'user', content, files });

describe('own key: files reach the model', () => {
  it('sends a photo beside the words of the question', async () => {
    const { requests } = await ask([question([PHOTO])]);
    expect(requests[0]?.messages).toEqual([
      { role: 'user', content: [{ type: 'text', text: 'How wide is it?' }, { type: 'file', mediaType: 'image/png', filename: 'room.png', data: PNG }] },
    ]);
  });

  it('takes a photo without words', async () => {
    const { requests } = await ask([question([PHOTO], '')]);
    expect(requests[0]?.messages[0]?.content).toEqual([{ type: 'file', mediaType: 'image/png', filename: 'room.png', data: PNG }]);
  });

  it('takes a file that came as base64 text', async () => {
    const { requests } = await ask([question([{ name: 'a.png', type: 'image/png', size: 8, data: 'iVBORw0KGgo=' }])]);
    expect(requests[0]?.messages[0]?.content).toContainEqual({ type: 'file', mediaType: 'image/png', filename: 'a.png', data: 'iVBORw0KGgo=' });
  });

  it('sends a phone video to Gemini under the type name Gemini knows', async () => {
    const { requests } = await ask([question([CLIP])]);
    expect(requests[0]?.messages[0]?.content).toContainEqual({ type: 'file', mediaType: 'video/mov', filename: 'room.mov', data: new Uint8Array(4) });
  });

  it.each([
    ['anthropic', undefined, CLIP],
    ['openai', undefined, CLIP],
    ['deepseek', undefined, CLIP],
    ['google', undefined, { name: 'a.zip', type: 'application/zip', size: 1, data: 'AA==' }],
  ] as const)('asks no model that cannot read the file: %s %s', async (provider, model, file) => {
    const { events, requests } = await ask([question([file])], { provider, model });
    expect(requests).toHaveLength(0);
    expect(events).toEqual([{ type: 'error', code: 'cannot_read_files' }, { type: 'done' }]);
  });

  it('stays with a model the app asked for by name, and moves on from a saved one that reads no pictures', async () => {
    const named = await ask([question([PHOTO])], { provider: 'deepseek' }, { provider: 'deepseek', model: 'deepseek-v4-pro' });
    expect(named.events[0]).toEqual({ type: 'error', code: 'cannot_read_files' });
    const saved = await ask([question([PHOTO])], { provider: 'deepseek', model: 'deepseek-v4-pro' });
    expect(saved.events[0]).toEqual({ type: 'model', provider: 'deepseek', model: 'deepseek-flash' });
  });

  it('sends the photo of the last question that had one again, so a follow-up can be about it', async () => {
    const history: ChatMessage[] = [
      question([{ ...PHOTO, name: 'first.png' }], 'And this one?'),
      { role: 'assistant', content: 'A hall.' },
      question([PHOTO]),
      { role: 'assistant', content: 'What is the height?' },
      { role: 'user', content: '9 ft' },
    ];
    const { requests } = await ask(history);
    expect(requests[0]?.messages.map((message) => (typeof message.content === 'string' ? message.content : message.content.map((part) => part.type)))).toEqual([
      'And this one?',
      'A hall.',
      ['text', 'file'],
      'What is the height?',
      '9 ft',
    ]);
    const none = await ask(history, { settings: { earlierFiles: 0 } });
    expect(none.requests[0]?.messages.every((message) => typeof message.content === 'string')).toBe(true);
  });

  it('leaves an earlier video out for a model that cannot read it, and still answers', async () => {
    const { requests, events } = await ask([question([CLIP]), { role: 'assistant', content: 'A hall.' }, { role: 'user', content: 'Thanks' }], { provider: 'anthropic' });
    expect(requests[0]?.messages[0]?.content).toBe('How wide is it?');
    expect(events.at(-2)?.type).toBe('text');
  });

  it('turns to a saved key that reads the file when the usual model cannot, and back again', async () => {
    const vault = createKeyVault({ indexedDB: new IDBFactory(), databaseName: 'own-key-switch' });
    await vault.setKey('anthropic', 'planted-key-value');
    await vault.setKey('google', 'planted-key-value');
    await vault.setDefaultProvider('anthropic');
    const transport = createOwnKeyTransport(createBrowserModels(vault), {
      async *run() {
        yield { type: 'text', delta: 'ok' };
      },
    });
    const asked: string[] = [];
    const histories: ChatMessage[][] = [
      [question([PHOTO])],
      [question([CLIP])],
      [question([CLIP]), { role: 'assistant', content: 'A hall.' }, { role: 'user', content: 'And the door?' }],
      [question([CLIP]), { role: 'assistant', content: 'A hall.' }, question([PHOTO])],
      [{ role: 'user', content: 'Thanks' }],
    ];
    for (const history of histories) {
      for await (const event of transport.send(history)) if (event.type === 'model') asked.push(event.provider);
    }
    expect(asked).toEqual(['anthropic', 'google', 'google', 'anthropic', 'anthropic']);
  });

  it('gives the page search the words only', async () => {
    const seen: ChatMessage[][] = [];
    await ask([question([PHOTO])], {
      settings: {
        ground: async (messages) => {
          seen.push(messages);
          return { kind: 'answer', sources: [], system: 'Rules', maxOutputTokens: 100 };
        },
      },
    });
    expect(seen).toEqual([[{ role: 'user', content: 'How wide is it?' }]]);
  });

  it('uses the model that took the place of a saved one that was shut down', async () => {
    const { events } = await ask([{ role: 'user', content: 'Hi' }], { provider: 'openai', model: 'gpt-5-mini' });
    expect(events[0]).toEqual({ type: 'model', provider: 'openai', model: 'gpt-6-luna' });
  });

  it('uploads files to Google once when they are too big to go with the question', async () => {
    const big = { name: 'walk.mp4', type: 'video/mp4', size: 15_000_000, data: '', blob: new Blob([new Uint8Array(15_000_000)], { type: 'video/mp4' }) };
    const calls: { url: string; command: string | null; offset: string | null; bytes: number }[] = [];
    let polls = 0;
    const fetch: typeof globalThis.fetch = async (input, init) => {
      const headers = new Headers(init?.headers);
      const body = init?.body;
      calls.push({ url: String(input), command: headers.get('x-goog-upload-command'), offset: headers.get('x-goog-upload-offset'), bytes: body instanceof Blob ? body.size : 0 });
      if (headers.get('x-goog-upload-command') === 'start') {
        expect(headers.get('x-goog-api-key')).toBe('planted-key-value');
        expect(headers.get('x-goog-upload-header-content-length')).toBe('15000000');
        return new Response('{}', { headers: { 'x-goog-upload-url': 'https://upload.example/session' } });
      }
      if (String(input) === 'https://upload.example/session') return Response.json({ file: { name: 'files/abc', state: 'PROCESSING' } });
      polls += 1;
      return Response.json({ name: 'files/abc', state: polls > 1 ? 'ACTIVE' : 'PROCESSING', uri: 'https://generativelanguage.googleapis.com/v1beta/files/abc' });
    };
    const vault = createKeyVault({ indexedDB: new IDBFactory(), databaseName: 'own-key-upload' });
    await vault.setKey('google', 'planted-key-value');
    const requests: StreamRequest[] = [];
    const transport = createOwnKeyTransport(createBrowserModels(vault, { fetch, uploadPollMs: 1 }), {
      async *run(request) {
        requests.push(request);
        yield { type: 'text', delta: 'ok' };
      },
    });
    for (const content of ['What is here?', 'And the door?']) for await (const _ of transport.send([question([big], content)])) continue;
    expect(requests).toHaveLength(2);
    for (const request of requests) {
      expect(request.messages[0]?.content).toContainEqual({
        type: 'file',
        mediaType: 'video/mp4',
        filename: 'walk.mp4',
        data: new URL('https://generativelanguage.googleapis.com/v1beta/files/abc'),
      });
    }
    expect(calls.map(({ command, offset, bytes }) => [command, offset, bytes])).toEqual([
      ['start', null, 0],
      ['upload', '0', 8_388_608],
      ['upload, finalize', '8388608', 15_000_000 - 8_388_608],
      [null, null, 0],
      [null, null, 0],
    ]);
  });
});

describe('own key: the model can propose changes', () => {
  const actions = { rows: [WALLS] };
  const call: StreamPart = { type: 'tool-call', call: { toolCallId: 't1', toolName: 'draw_room', input: { width: 3000 } } };

  it('gives the model the actions as tools and in its instructions', async () => {
    const { requests } = await ask([{ role: 'user', content: 'Draw it' }], { settings: { actions, system: 'You help with rooms.' } });
    expect(Object.keys(requests[0]?.tools ?? {})).toEqual(['draw_room', 'note_assumptions']);
    expect(requests[0]?.system).toMatch(/^You help with rooms\.\n\n## Actions/);
  });

  it('turns the calls into a proposal for the person', async () => {
    const { events } = await ask([{ role: 'user', content: 'Draw it' }], { parts: [{ type: 'text', delta: 'Here.' }, call], settings: { actions } });
    expect(events.slice(1)).toEqual([
      { type: 'text', delta: 'Here.' },
      {
        type: 'proposal',
        proposal: {
          changes: [{ id: 't1', action: 'draw_room', args: { width: 3000 }, label: 'Room 3000 mm wide' }],
          assumptions: [],
          openQuestions: [],
          understoodWithoutAI: false,
        },
      },
      { type: 'done' },
    ]);
  });

  it('refuses wrong values in plain words, and says nothing about an empty note', async () => {
    const wrong = await ask([{ role: 'user', content: 'Draw it' }], {
      parts: [{ type: 'tool-call', call: { toolCallId: 't1', toolName: 'draw_room', input: { width: 0 } } }],
      settings: { actions },
    });
    expect(wrong.events.find((event) => event.type === 'refused')).toBeDefined();
    const empty = await ask([{ role: 'user', content: 'Hello' }], {
      parts: [{ type: 'text', delta: 'Hi' }, { type: 'tool-call', call: { toolCallId: 'n', toolName: 'note_assumptions', input: { assumptions: [], openQuestions: [] } } }],
      settings: { actions },
    });
    expect(empty.events.map((event) => event.type)).toEqual(['model', 'text', 'done']);
  });

  it('tells the model what it proposed before, as calls it made', async () => {
    const { requests } = await ask(
      [
        { role: 'user', content: 'Draw it' },
        { role: 'assistant', content: 'What is the height?', changes: [{ action: 'draw_room', args: { width: 3000 } }, { action: 'gone', args: {} }] },
        { role: 'user', content: 'Wider' },
      ],
      { settings: { actions } },
    );
    const [, said, result] = requests[0]?.messages ?? [];
    expect(said).toEqual({
      role: 'assistant',
      content: [
        { type: 'text', text: 'What is the height?' },
        { type: 'tool-call', toolCallId: 'earlier-1-0', toolName: 'draw_room', input: { width: 3000 } },
      ],
    });
    expect(result).toMatchObject({ role: 'tool', content: [{ type: 'tool-result', toolCallId: 'earlier-1-0', toolName: 'draw_room' }] });
  });

  it('reads the instructions anew for every question', async () => {
    let shapes = 0;
    const settings: OwnKeyTransportSettings = { system: () => `Shapes: ${(shapes += 1)}` };
    const first = await ask([{ role: 'user', content: 'a' }], { settings });
    const second = await ask([{ role: 'user', content: 'b' }], { settings });
    expect([first.requests[0]?.system, second.requests[0]?.system]).toEqual(['Shapes: 1', 'Shapes: 2']);
  });
});
