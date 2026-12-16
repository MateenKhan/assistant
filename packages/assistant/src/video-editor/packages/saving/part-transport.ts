export type PartPutAnswer = { readonly status: number; readonly etag: string | null };

export type PartTransport = {
  readonly putPart: (url: string, body: Blob, onBytes: (sentBytes: number) => void, signal: AbortSignal) => Promise<PartPutAnswer>;
};

const ETAG_HEADER = 'ETag';

function putWithRequest(url: string, body: Blob, onBytes: (sentBytes: number) => void, signal: AbortSignal): Promise<PartPutAnswer> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) {
      reject(new DOMException('Part upload stopped', 'AbortError'));
      return;
    }
    const request = new XMLHttpRequest();
    const stop = () => request.abort();
    const settle = () => signal.removeEventListener('abort', stop);
    request.open('PUT', url);
    request.upload.onprogress = (event) => onBytes(event.loaded);
    request.onload = () => {
      settle();
      resolve({ status: request.status, etag: request.getResponseHeader(ETAG_HEADER) });
    };
    request.onerror = () => {
      settle();
      reject(new Error('The connection to storage was lost while sending a part'));
    };
    request.ontimeout = request.onerror;
    request.onabort = () => {
      settle();
      reject(new DOMException('Part upload stopped', 'AbortError'));
    };
    signal.addEventListener('abort', stop, { once: true });
    request.send(body);
  });
}

export const xhrPartTransport: PartTransport = { putPart: putWithRequest };
