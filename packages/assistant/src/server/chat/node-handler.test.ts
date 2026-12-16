import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterEach, describe, expect, it } from 'vitest';
import { toNodeHandler } from './node-handler';

let server: Server | undefined;

afterEach(async () => {
  await new Promise<void>((resolve) => (server ? server.close(() => resolve()) : resolve()));
  server = undefined;
});

describe('toNodeHandler', () => {
  it('hands the method, headers and body to the fetch handler and streams its answer back', async () => {
    const seen: string[] = [];
    const handler = async (request: Request) => {
      seen.push(request.method, request.headers.get('x-probe') ?? '', await request.text());
      return new Response('data: {"type":"done"}\n\n', { status: 207, headers: { 'content-type': 'text/event-stream' } });
    };
    server = createServer((req, res) => void toNodeHandler(handler)(req, res));
    await new Promise<void>((resolve) => server!.listen(0, '127.0.0.1', resolve));
    const { port } = server.address() as AddressInfo;
    const response = await fetch(`http://127.0.0.1:${port}/chat`, {
      method: 'POST',
      headers: { 'x-probe': 'yes' },
      body: '{"messages":[]}',
    });
    expect(response.status).toBe(207);
    expect(response.headers.get('content-type')).toBe('text/event-stream');
    expect(await response.text()).toBe('data: {"type":"done"}\n\n');
    expect(seen).toEqual(['POST', 'yes', '{"messages":[]}']);
  });
});
