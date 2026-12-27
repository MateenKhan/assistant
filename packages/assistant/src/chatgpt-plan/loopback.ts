import { createServer, type Server } from 'node:http';
import { authorization, type Registration } from './oauth';

const HOST = '127.0.0.1';
const PATH = '/auth/callback';

export type LoginOptions = {
  openBrowser: (url: string) => void | Promise<void>;
  clientId?: string;
  signal?: AbortSignal;
};

async function listen(server: Server) {
  for (let port = 5300; port < 5400; port++) {
    try {
      await new Promise<void>((resolve, reject) => {
        function failed(error: Error) {
          server.off('listening', ready);
          reject(error);
        }
        function ready() {
          server.off('error', failed);
          resolve();
        }
        server.once('error', failed).once('listening', ready).listen(port, HOST);
      });
      return HOST + ':' + port;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'EADDRINUSE') throw error;
    }
  }
  throw new Error('No available port for ChatGPT sign-in');
}

export async function loginCallback(appName: string, hostId: string, options: LoginOptions, saved?: Registration) {
  const { signal, openBrowser } = options;
  signal?.throwIfAborted();
  const server = createServer();
  const host = await listen(server);
  const attempt = authorization(appName, hostId, 'http://' + host + PATH, saved);
  let timer: ReturnType<typeof setTimeout> | undefined;
  let cancel: () => void = () => undefined;
  try {
    const params = await new Promise<URLSearchParams>((resolve, reject) => {
      cancel = () => reject(new Error('ChatGPT sign-in cancelled or timed out'));
      timer = setTimeout(cancel, 300000);
      signal?.addEventListener('abort', cancel, { once: true });
      if (signal?.aborted) return cancel();
      server.on('request', (request, response) => {
        response.setHeader('cache-control', 'no-store');
        response.setHeader('referrer-policy', 'no-referrer');
        response.setHeader('connection', 'close');
        response.setHeader('content-type', 'text/plain; charset=utf-8');
        const path = request.url?.split('?')[0];
        if (request.headers.host !== host || request.method !== 'GET' || path !== PATH) {
          response.writeHead(404).end();
          return;
        }
        const result = new URL(request.url!, attempt.redirect).searchParams;
        if (result.get('state') !== attempt.state) {
          response.writeHead(400).end('Invalid sign-in attempt.');
          return;
        }
        response.end('Return to the app to check sign-in. You can close this tab.', () => resolve(result));
      });
      Promise.resolve(openBrowser(attempt.url)).catch(() => reject(new Error('Could not open ChatGPT sign-in')));
    });
    return { attempt, params };
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', cancel);
    server.close();
    server.closeAllConnections?.();
  }
}
