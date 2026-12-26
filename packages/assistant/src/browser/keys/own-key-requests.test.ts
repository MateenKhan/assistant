import { IDBFactory } from 'fake-indexeddb';
import { describe, expect, it } from 'vitest';
import type { ActionRow } from '../../actions/action-types';
import { createBrowserModels } from './browser-models';
import type { ChatEvent, ChatMessage } from './chat-transport';
import { createKeyVault } from './key-vault';
import { createOwnKeyTransport } from './own-key-transport';
import type { ProviderId } from './providers';

const PNG = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
const PNG_TEXT = 'iVBORw0KGgo=';
const photo = { name: 'room.png', type: 'image/png', size: 8, data: '', blob: new Blob([PNG], { type: 'image/png' }) };
const clip = (bytes: number) => ({ name: 'walk.mp4', type: 'video/mp4', size: bytes, data: '', blob: new Blob([new Uint8Array(bytes)], { type: 'video/mp4' }) });
const FILE_URI = 'https://generativelanguage.googleapis.com/v1beta/files/abc';

const WALLS: ActionRow = {
  name: 'draw_room',
  description: 'Draw a room.',
  parameters: { type: 'object', properties: { width: { type: 'number' } }, required: ['width'], additionalProperties: false },
  label: () => 'Room',
};

const line = (data: object, event?: string): string => `${event ? `event: ${event}\n` : ''}data: ${JSON.stringify(data)}\n\n`;

const REPLIES: Record<string, string> = {
  google: line({ candidates: [{ content: { role: 'model', parts: [{ text: 'Ok' }, { functionCall: { name: 'draw_room', args: { width: 3000 } } }] }, finishReason: 'STOP' }], usageMetadata: { promptTokenCount: 5, candidatesTokenCount: 2 } }),
  anthropic: [
    line({ type: 'message_start', message: { id: 'm', type: 'message', role: 'assistant', model: 'x', content: [], stop_reason: null, stop_sequence: null, usage: { input_tokens: 5, output_tokens: 1 } } }, 'message_start'),
    line({ type: 'content_block_start', index: 0, content_block: { type: 'tool_use', id: 't1', name: 'draw_room', input: {} } }, 'content_block_start'),
    line({ type: 'content_block_delta', index: 0, delta: { type: 'input_json_delta', partial_json: '{"width":3000}' } }, 'content_block_delta'),
    line({ type: 'content_block_stop', index: 0 }, 'content_block_stop'),
    line({ type: 'message_delta', delta: { stop_reason: 'tool_use', stop_sequence: null }, usage: { output_tokens: 9 } }, 'message_delta'),
    line({ type: 'message_stop' }, 'message_stop'),
  ].join(''),
  deepseek: `${line({ id: 'd', created: 1, model: 'deepseek-flash', choices: [{ index: 0, delta: { role: 'assistant', tool_calls: [{ index: 0, id: 't1', type: 'function', function: { name: 'draw_room', arguments: '{"width":3000}' } }] }, finish_reason: 'tool_calls' }] })}data: [DONE]\n\n`,
};

async function talk(provider: ProviderId, messages: ChatMessage[]): Promise<{ events: ChatEvent[]; bodies: string[]; urls: string[] }> {
  const vault = createKeyVault({ indexedDB: new IDBFactory(), databaseName: 'own-key-requests' });
  await vault.setKey(provider, 'planted-key-value');
  const bodies: string[] = [];
  const urls: string[] = [];
  const fetch: typeof globalThis.fetch = async (input, init) => {
    const url = String(input instanceof Request ? input.url : input);
    urls.push(url);
    const headers = new Headers(init?.headers);
    if (headers.get('x-goog-upload-command') === 'start') return new Response('{}', { headers: { 'x-goog-upload-url': 'https://upload.example/s' } });
    if (url === 'https://upload.example/s') return Response.json({ file: { name: 'files/abc', state: 'ACTIVE', uri: FILE_URI } });
    bodies.push(String(init?.body));
    return new Response(REPLIES[provider], { headers: { 'content-type': 'text/event-stream' } });
  };
  const events: ChatEvent[] = [];
  const transport = createOwnKeyTransport(createBrowserModels(vault, { fetch }), { actions: { rows: [WALLS] } });
  for await (const event of transport.send(messages)) events.push(event);
  return { events, bodies, urls };
}

const ASKED: ChatMessage[] = [
  { role: 'user', content: 'Draw a room' },
  { role: 'assistant', content: '', changes: [{ action: 'draw_room', args: { width: 2000 } }] },
  { role: 'user', content: 'Now like this photo', files: [photo] },
];

describe('own key: what really leaves the browser', () => {
  it.each(['google', 'anthropic', 'deepseek'] as const)('%s gets the photo, the actions and the earlier call, and its call becomes a proposal', async (provider) => {
    const { events, bodies } = await talk(provider, ASKED);
    expect(bodies).toHaveLength(1);
    expect(bodies[0]).toContain(PNG_TEXT);
    expect(bodies[0]).toContain('note_assumptions');
    expect(bodies[0]?.replaceAll('\\"', '"')).toContain('"width":2000');
    expect(events.find((event) => event.type === 'proposal')).toMatchObject({ proposal: { changes: [{ action: 'draw_room', args: { width: 3000 } }] } });
    expect(events.at(-1)).toEqual({ type: 'done' });
    expect(events.filter((event) => event.type === 'error')).toEqual([]);
  });

  it('a short video goes to Gemini inside the question', async () => {
    const { bodies } = await talk('google', [{ role: 'user', content: 'What is here?', files: [clip(30)] }]);
    expect(JSON.parse(bodies[0]!).contents[0].parts[1]).toEqual({ inlineData: { mimeType: 'video/mp4', data: btoa('\0'.repeat(30)) } });
  });

  it('a long video goes to Gemini by its address at Google, and is not fetched back', async () => {
    const { bodies, urls } = await talk('google', [{ role: 'user', content: 'What is here?', files: [clip(15_000_000)] }]);
    expect(JSON.parse(bodies[0]!).contents[0].parts[1]).toEqual({ fileData: { mimeType: 'video/mp4', fileUri: FILE_URI } });
    expect(urls).not.toContain(FILE_URI);
  });
});
