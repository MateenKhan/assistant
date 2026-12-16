import { create } from 'zustand';
import { useCameraLink } from '../camera/camera-link';
import { filmBeatsMs } from '../event-kinds/film-beats';
import { filmWithEvents } from '../event-kinds/listed-film';
import { PAID_FILM_SECONDS } from '../host/account';
import { editorHost } from '../host/current';
import { downloadBlob } from '../host/takes';
import { filmLengthMs } from '../model/film-length';
import type { Edit } from '../model/timeline';
import type { Take } from '../storage/takes';
import { filmCameraNow } from './camera-pieces';
import { FILM_NAME_PREFIX, type Film, type FilmJob, type WorkerAnswer, type WorkerAsk } from './film-job';
import { filmTooLong, rateNeedsPlan, tooLongMessage } from './film-limits';
import type { FilmSettings } from './film-size';
import { jobTransfers, prepareJob } from './prepare-job';
import { FilmCancelled, renderFilm } from './render-film';

export type ExportStatus = 'idle' | 'preparing' | 'running' | 'done' | 'failed';

type ExportState = {
  status: ExportStatus;
  share: number;
  message: string | null;
  fileName: string | null;
  format: string | null;
  offThread: boolean | null;
  silent: boolean;
  url: string | null;
};

export const useFilmExport = create<ExportState>(() => ({
  status: 'idle',
  share: 0,
  message: null,
  fileName: null,
  format: null,
  offThread: null,
  silent: false,
  url: null,
}));

let cancelNow: (() => void) | null = null;

class OffThreadRefused extends Error {}

function stamp(): string {
  return new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
}

function onWorker(job: FilmJob): { film: Promise<Film>; cancel: () => void } {
  const worker = new Worker(new URL('./export-worker.ts', import.meta.url), { type: 'module' });
  let settle: ((error: Error) => void) | null = null;
  const film = new Promise<Film>((resolve, reject) => {
    settle = reject;
    worker.onmessage = (event: MessageEvent<WorkerAnswer>) => {
      const answer = event.data;
      if (answer.type === 'progress') useFilmExport.setState({ share: answer.share });
      else if (answer.type === 'done') resolve(answer.film);
      else reject(answer.unsupported ? new OffThreadRefused(answer.message) : new Error(answer.message));
    };
    worker.onerror = (event) => reject(new OffThreadRefused(event.message || 'The export worker would not start.'));
    const ask: WorkerAsk = { type: 'start', job };
    worker.postMessage(ask, jobTransfers(job));
  }).finally(() => worker.terminate());
  return { film, cancel: () => settle?.(new FilmCancelled('cancelled')) };
}

function onPage(job: FilmJob): { film: Promise<Film>; cancel: () => void } {
  let cancelled = false;
  const film = renderFilm(job, {
    onProgress: (share) => useFilmExport.setState({ share }),
    cancelled: () => cancelled,
    makeCanvas: (width, height) => {
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      return canvas;
    },
  });
  return { film, cancel: () => (cancelled = true) };
}

function running(job: FilmJob): FilmJob {
  useFilmExport.setState({ status: 'running' });
  return job;
}

async function render(edit: Edit, takeById: Map<string, Take>, settings: FilmSettings): Promise<{ film: Film; offThread: boolean }> {
  const canWork = typeof Worker !== 'undefined' && typeof OffscreenCanvas !== 'undefined';
  if (canWork) {
    const run = onWorker(running(await prepareJob(edit, takeById, settings)));
    cancelNow = run.cancel;
    try {
      return { film: await run.film, offThread: true };
    } catch (error) {
      if (!(error instanceof OffThreadRefused)) throw error;
    }
  }
  const run = onPage(running(await prepareJob(edit, takeById, settings)));
  cancelNow = run.cancel;
  return { film: await run.film, offThread: false };
}

function refusedForLength(edit: Edit): boolean {
  const lengthMs = filmLengthMs(edit);
  const limitSeconds = editorHost().account.filmSecondsLimit();
  if (!filmTooLong(lengthMs, limitSeconds)) return false;
  useFilmExport.setState({
    status: 'failed',
    share: 0,
    message: tooLongMessage(lengthMs, limitSeconds, PAID_FILM_SECONDS),
    fileName: null,
    format: null,
    offThread: null,
    silent: false,
    url: null,
  });
  return true;
}

async function acquireWakeLock(): Promise<{ release: () => Promise<void> } | null> {
  const nav =
    typeof navigator !== 'undefined'
      ? (navigator as Navigator & { wakeLock?: { request: (type: 'screen') => Promise<{ release: () => Promise<void> }> } })
      : null;
  if (!nav?.wakeLock) return null;
  try {
    return await nav.wakeLock.request('screen');
  } catch {
    return null;
  }
}

export async function exportFilm(edit: Edit, takeById: Map<string, Take>, settings: FilmSettings): Promise<void> {
  if (useFilmExport.getState().status === 'running' || useFilmExport.getState().status === 'preparing') return;
  if (rateNeedsPlan(settings.fps) && !editorHost().account.passGate('film-hfr-export')) return;
  const previous = useFilmExport.getState().url;
  if (previous) URL.revokeObjectURL(previous);
  if (refusedForLength(edit)) return;
  useFilmExport.setState({
    status: 'preparing',
    share: 0,
    message: null,
    fileName: null,
    format: null,
    offThread: null,
    silent: false,
    url: null,
  });
  const wakeLock = await acquireWakeLock();
  try {
    const filming = new AbortController();
    cancelNow = () => filming.abort();
    const filmed = await filmCameraNow(edit, takeById, useCameraLink.getState().camera, filming.signal);
    const { film, offThread } = await render(filmWithEvents(filmed.edit, filmBeatsMs(filmed.edit)), filmed.takeById, settings);
    const fileName = `${FILM_NAME_PREFIX}-${stamp()}.${film.format.extension}`;
    const blob = new Blob([film.bytes], { type: film.format.mimeType });
    downloadBlob(blob, fileName);
    useFilmExport.setState({
      status: 'done',
      share: 1,
      fileName,
      format: `${film.format.extension.toUpperCase()} (${film.format.videoCodec})`,
      offThread,
      silent: film.silent,
      url: URL.createObjectURL(blob),
    });
  } catch (error) {
    if (error instanceof FilmCancelled) useFilmExport.setState({ status: 'idle', share: 0 });
    else
      useFilmExport.setState({
        status: 'failed',
        message: `The film was not made: ${(error as Error).message} Your takes and edits are untouched.`,
      });
  } finally {
    await wakeLock?.release().catch(() => undefined);
    cancelNow = null;
  }
}

export function cancelFilmExport(): void {
  cancelNow?.();
}
