import type { IncomingMessage, ServerResponse } from 'node:http';
import type { ChatHandler } from './create-chat-handler';

export type NodeHandler = (req: IncomingMessage, res: ServerResponse) => Promise<void>;

const BODYLESS: ReadonlySet<string> = new Set(['GET', 'HEAD']);

async function readBody(req: IncomingMessage): Promise<Buffer> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk);
  return Buffer.concat(chunks);
}

function toHeaders(req: IncomingMessage): Headers {
  const headers = new Headers();
  for (const [name, value] of Object.entries(req.headers)) {
    if (Array.isArray(value)) value.forEach((item) => headers.append(name, item));
    else if (value !== undefined) headers.set(name, value);
  }
  return headers;
}

async function toRequest(req: IncomingMessage, signal: AbortSignal): Promise<Request> {
  const method = req.method ?? 'GET';
  const url = new URL(req.url ?? '/', `http://${req.headers.host ?? 'localhost'}`);
  const body = BODYLESS.has(method) ? undefined : new Uint8Array(await readBody(req));
  return new Request(url, { method, headers: toHeaders(req), body, signal });
}

async function pipeBody(response: Response, res: ServerResponse): Promise<void> {
  if (!response.body) return;
  const reader = response.body.getReader();
  res.once('close', () => void reader.cancel().catch(() => undefined));
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return;
    res.write(value);
  }
}

export function toNodeHandler(handler: ChatHandler): NodeHandler {
  return async (req, res) => {
    const controller = new AbortController();
    res.once('close', () => {
      if (!res.writableFinished) controller.abort();
    });
    const response = await handler(await toRequest(req, controller.signal));
    res.writeHead(response.status, Object.fromEntries(response.headers.entries()));
    try {
      await pipeBody(response, res);
    } catch {
      controller.abort();
    } finally {
      res.end();
    }
  };
}
