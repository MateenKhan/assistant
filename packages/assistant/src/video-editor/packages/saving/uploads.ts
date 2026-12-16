import { useSyncExternalStore } from 'react';
import { type SavingHost, type SavingItem, savingHost } from './host-port';
import { EMPTY_UPLOADS, keepPageOpen, type UploadEvent, type UploadQueue, uploadStep } from './upload-queue';

export type CloudPress = 'plan-asked' | 'started';

let queue: UploadQueue = EMPTY_UPLOADS;
const listeners = new Set<() => void>();
const items = new Map<string, SavingItem>();
const runs = new Map<string, AbortController>();
let frameAsked = false;
let leaveGuarded = false;

function askLeaveWarning(event: BeforeUnloadEvent): void {
  event.preventDefault();
  event.returnValue = '';
}

function guardLeaving(on: boolean): void {
  if (on === leaveGuarded || typeof window === 'undefined') return;
  leaveGuarded = on;
  if (on) window.addEventListener('beforeunload', askLeaveWarning);
  else window.removeEventListener('beforeunload', askLeaveWarning);
}

function tellListeners(): void {
  frameAsked = false;
  for (const listener of listeners) listener();
}

function askRedraw(): void {
  if (frameAsked) return;
  frameAsked = true;
  if (typeof requestAnimationFrame === 'function') requestAnimationFrame(tellListeners);
  else queueMicrotask(tellListeners);
}

function dispatch(event: UploadEvent): void {
  queue = uploadStep(queue, event);
  guardLeaving(keepPageOpen(queue));
  askRedraw();
}

export function uploadQueue(): UploadQueue {
  return queue;
}

export function pageGuarded(): boolean {
  return leaveGuarded;
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useUploads(): UploadQueue {
  return useSyncExternalStore(subscribe, uploadQueue, uploadQueue);
}

async function send(host: SavingHost, item: SavingItem): Promise<void> {
  runs.get(item.id)?.abort();
  const run = new AbortController();
  runs.set(item.id, run);
  const current = () => runs.get(item.id) === run && !run.signal.aborted;
  try {
    const answer = await host.saveOnline(
      item,
      (sentBytes, totalBytes) => {
        if (current()) dispatch({ type: 'progress', id: item.id, sentBytes, totalBytes });
      },
      run.signal,
    );
    if (!current()) return;
    if (answer.ok) {
      dispatch({ type: 'done', id: item.id });
      return;
    }
    if (answer.refusal.kind === 'needs-plan') {
      dispatch({ type: 'cancel', id: item.id });
      host.openPlan(answer.refusal.offer);
      return;
    }
    dispatch({ type: 'fail', id: item.id, message: answer.refusal.message });
    host.notice(answer.refusal.message);
  } catch (error) {
    if (!current()) return;
    const message = error instanceof Error ? error.message : String(error);
    dispatch({ type: 'fail', id: item.id, message });
    host.notice(message);
  } finally {
    if (runs.get(item.id) === run) runs.delete(item.id);
  }
}

export function pressCloud(item: SavingItem, host: SavingHost = savingHost()): CloudPress {
  const entitlement = host.entitlement();
  if (!entitlement.allowed) {
    host.openPlan(entitlement.offer);
    return 'plan-asked';
  }
  items.set(item.id, item);
  dispatch({ type: 'add', id: item.id, name: item.name });
  void send(host, item);
  return 'started';
}

export function retryUpload(id: string, host: SavingHost = savingHost()): void {
  const item = items.get(id);
  if (!item) return;
  dispatch({ type: 'retry', id });
  void send(host, item);
}

export function cancelUpload(id: string): void {
  runs.get(id)?.abort();
  runs.delete(id);
  dispatch({ type: 'cancel', id });
}

export function resetUploadsForCheck(): void {
  for (const run of runs.values()) run.abort();
  runs.clear();
  queue = EMPTY_UPLOADS;
  items.clear();
  guardLeaving(false);
}
