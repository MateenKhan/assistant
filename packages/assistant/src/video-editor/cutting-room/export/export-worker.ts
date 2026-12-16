import { UnsupportedHere, type WorkerAnswer, type WorkerAsk } from './film-job';
import { renderFilm } from './render-film';

const scope = self as unknown as { onmessage: ((event: MessageEvent<WorkerAsk>) => void) | null; postMessage: (answer: WorkerAnswer, transfer?: Transferable[]) => void };

scope.onmessage = (event) => {
  if (event.data.type !== 'start') return;
  renderFilm(event.data.job, {
    onProgress: (share) => scope.postMessage({ type: 'progress', share }),
    cancelled: () => false,
    makeCanvas: (width, height) => new OffscreenCanvas(width, height),
  })
    .then((film) => scope.postMessage({ type: 'done', film }, [film.bytes]))
    .catch((error: unknown) =>
      scope.postMessage({ type: 'failed', message: error instanceof Error ? error.message : String(error), unsupported: error instanceof UnsupportedHere }),
    );
};
