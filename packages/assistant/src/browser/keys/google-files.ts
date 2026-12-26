const HOST = 'https://generativelanguage.googleapis.com';
const START_URL = `${HOST}/upload/v1beta/files`;
const CHUNK_BYTES = 8 * 1024 * 1024;
const KEPT_MS = 47 * 60 * 60 * 1000;

export type GoogleFileSettings = {
  apiKey: string;
  fetch?: typeof globalThis.fetch;
  pollMs?: number;
  readyWithinMs?: number;
};

type RemoteFile = { name?: unknown; uri?: unknown; state?: unknown };

export class FileUploadError extends Error {
  readonly statusCode: number | undefined;

  constructor(message: string, statusCode?: number) {
    super(message);
    this.name = 'FileUploadError';
    this.statusCode = statusCode;
  }
}

function fileOf(body: unknown): RemoteFile {
  if (typeof body !== 'object' || body === null) return {};
  const inner = (body as { file?: unknown }).file;
  return (typeof inner === 'object' && inner !== null ? inner : body) as RemoteFile;
}

function wait(ms: number, signal: AbortSignal | undefined): Promise<void> {
  return new Promise((resolve, reject) => {
    const stop = (): void => {
      clearTimeout(timer);
      reject(signal?.reason ?? new Error('stopped'));
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', stop);
      resolve();
    }, ms);
    if (signal?.aborted) stop();
    else signal?.addEventListener('abort', stop, { once: true });
  });
}

async function checked(answer: Response, step: string): Promise<Response> {
  if (answer.ok) return answer;
  throw new FileUploadError(`Google did not take the file (${step}, status ${answer.status}).`, answer.status);
}

export async function uploadToGoogle(blob: Blob, type: string, settings: GoogleFileSettings, signal?: AbortSignal): Promise<string> {
  const { apiKey, pollMs = 2000, readyWithinMs = 5 * 60 * 1000 } = settings;
  const send = settings.fetch ?? globalThis.fetch.bind(globalThis);
  const stops = signal ? { signal } : {};
  const start = await checked(
    await send(START_URL, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-goog-api-key': apiKey,
        'x-goog-upload-protocol': 'resumable',
        'x-goog-upload-command': 'start',
        'x-goog-upload-header-content-length': String(blob.size),
        'x-goog-upload-header-content-type': type,
      },
      body: JSON.stringify({ file: { display_name: 'attachment' } }),
      ...stops,
    }),
    'start',
  );
  const address = start.headers.get('x-goog-upload-url');
  if (!address) throw new FileUploadError('Google gave no address to send the file to.');

  let file: RemoteFile = {};
  for (let offset = 0; offset < blob.size; offset += CHUNK_BYTES) {
    const end = Math.min(blob.size, offset + CHUNK_BYTES);
    const last = end === blob.size;
    const answer = await checked(
      await send(address, {
        method: 'POST',
        headers: { 'x-goog-upload-command': last ? 'upload, finalize' : 'upload', 'x-goog-upload-offset': String(offset) },
        body: blob.slice(offset, end),
        ...stops,
      }),
      'upload',
    );
    if (last) file = fileOf(await answer.json());
  }

  const until = Date.now() + readyWithinMs;
  while (file.state !== 'ACTIVE') {
    if (file.state === 'FAILED') throw new FileUploadError('Google could not read the file.');
    if (typeof file.name !== 'string' || Date.now() > until) throw new FileUploadError('Google did not get the file ready in time.');
    await wait(pollMs, signal);
    const answer = await checked(await send(`${HOST}/v1beta/${file.name}`, { headers: { 'x-goog-api-key': apiKey }, ...stops }), 'state');
    file = fileOf(await answer.json());
  }
  if (typeof file.uri !== 'string') throw new FileUploadError('Google gave no address for the file.');
  return file.uri;
}

export type PlaceFile = (blob: Blob, type: string, signal?: AbortSignal) => Promise<string>;

type Placed = { uri: string; until: number };

export function createGooglePlaces(now: () => number = Date.now): (settings: GoogleFileSettings) => PlaceFile {
  const placed = new WeakMap<Blob, Map<string, Placed>>();
  return (settings) => async (blob, type, signal) => {
    const byKey = placed.get(blob) ?? new Map<string, Placed>();
    placed.set(blob, byKey);
    const known = byKey.get(settings.apiKey);
    if (known && known.until > now()) return known.uri;
    const uri = await uploadToGoogle(blob, type, settings, signal);
    byKey.set(settings.apiKey, { uri, until: now() + KEPT_MS });
    return uri;
  };
}
