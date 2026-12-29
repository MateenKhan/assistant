import { type ProviderId, type Route, validRoute } from './catalogue';
import { classify, limitsFor, RoutingError, type Health } from './failure';

export type HealthStore = {
  read(id: ProviderId): Health | undefined;
  write(id: ProviderId, value?: Health): void;
};

export function memoryState(): HealthStore {
  const cache = new Map<ProviderId, Health>();
  return {
    read: id => cache.get(id),
    write(id, value) {
      if (value) cache.set(id, value);
      else cache.delete(id);
    },
  };
}

export type RouterSettings = {
  routes: () => readonly Route[];
  state?: HealthStore;
  timeoutMs?: number;
  maxAttempts?: number;
  parallelPerProvider?: number;
  now?: () => number;
  onFailure?: (id: ProviderId, health: Health) => void;
};

export type Router = ReturnType<typeof createRouter>;
export type Attempt = {
  signal: AbortSignal;
  timeoutMs: number;
  hold: (done: Promise<void>) => void;
};

export function createRouter(settings: RouterSettings) {
  const now = settings.now ?? Date.now;
  const state = settings.state ?? memoryState();
  const active = new Map<ProviderId, number>();
  const limit = Math.max(1, settings.parallelPerProvider ?? 1);
  const timeout = Math.max(1, settings.timeoutMs ?? 30000);
  const attempts = Math.max(1, settings.maxAttempts ?? 10);
  const listeners = new Set<() => void>();
  let timer: ReturnType<typeof setTimeout> | undefined;

  function status(id: ProviderId) {
    const health = state.read(id);
    const cooling = health && (!health.until || health.until > now());
    const busy = (active.get(id) ?? 0) >= limit;
    const limits = health?.limits?.filter(item => !item.resetsAt || item.resetsAt > now());
    return { busy, limits, reason: cooling ? health.reason : undefined, until: cooling ? health.until : undefined };
  }

  function next(skip = new Set<ProviderId>(), pinned?: Route) {
    return settings.routes().find(row => {
      if (pinned && (row.id !== pinned.id || row.model !== pinned.model || row.account !== pinned.account)) return false;
      if (!validRoute(row) || skip.has(row.id)) return false;
      const current = status(row.id);
      return !current.busy && !current.reason;
    });
  }

  function nextTime() {
    const times = settings.routes().map(row => status(row.id).until).filter((at): at is number => !!at);
    return times.length ? Math.min(...times) : undefined;
  }

  function refresh() {
    clearTimeout(timer);
    if (!listeners.size) return;
    const at = nextTime();
    if (at) timer = setTimeout(refresh, Math.max(1, Math.min(2147483647, at - now())));
    for (const listener of listeners) {
      try {
        listener();
      } catch {
        listeners.delete(listener);
      }
    }
  }

  function subscribe(listener: () => void) {
    listeners.add(listener);
    refresh();
    return () => {
      listeners.delete(listener);
      if (!listeners.size) clearTimeout(timer);
    };
  }

  function watch(onChange: (route: Route | undefined) => void) {
    return subscribe(() => onChange(next()));
  }

  function startWorker(onChange: (route: Route | undefined) => void, intervalMs = 15000) {
    const stop = watch(onChange);
    const poll = setInterval(refresh, Math.max(1000, intervalMs));
    return () => {
      clearInterval(poll);
      stop();
    };
  }

  function reset(id: ProviderId) {
    state.write(id);
    refresh();
  }

  function observe(id: ProviderId, headers: Headers) {
    const limits = limitsFor(headers, now());
    if (limits.length && !status(id).reason) state.write(id, { failures: 0, limits });
    if (limits.some(item => item.remaining === 0) || headers.get('x-ratelimit-remaining') === '0') {
      fail(id, { status: 429, headers });
    }
  }

  function fail(id: ProviderId, error: unknown) {
    const health = classify(error, now(), state.read(id)?.failures ?? 0);
    if (health.reason === 'invalid_request' || health.reason === 'aborted') throw new RoutingError(health.reason);
    const remaining = state.read(id)?.limits;
    state.write(id, remaining ? { ...health, limits: remaining } : health);
    refresh();
    try {
      settings.onFailure?.(id, health);
    } catch {
      return;
    }
  }

  async function run<T>(task: (row: Route, attempt: Attempt) => PromiseLike<T>, signal?: AbortSignal, pinned?: Route): Promise<T> {
    const seen = new Set<ProviderId>();
    while (seen.size < attempts) {
      if (signal?.aborted) throw new RoutingError('aborted');
      const row = next(seen, pinned);
      if (!row) break;
      const { id } = row;
      seen.add(id);
      active.set(id, (active.get(id) ?? 0) + 1);
      const control = new AbortController();
      let held: Promise<void> | undefined;
      const abort = () => control.abort();
      signal?.addEventListener('abort', abort, { once: true });
      const alarm = setTimeout(abort, timeout);
      function release() {
        clearTimeout(alarm);
        signal?.removeEventListener('abort', abort);
        active.set(id, (active.get(id) ?? 1) - 1);
        refresh();
      }
      try {
        refresh();
        const expired = new Promise<never>((_, reject) => {
          control.signal.addEventListener('abort', () => reject(new RoutingError(signal?.aborted ? 'aborted' : 'timeout')), { once: true });
        });
        const result = await Promise.race([expired, task(row, { signal: control.signal, timeoutMs: timeout, hold: value => { held = value; } })]);
        if (!status(id).reason && state.read(id)?.failures) state.write(id);
        if (held) {
          clearTimeout(alarm);
          void held.catch(error => {
            if (!signal?.aborted) fail(id, error);
          }).catch(() => undefined).finally(release);
        }
        return result;
      } catch (error) {
        held = undefined;
        if (signal?.aborted) throw new RoutingError('aborted');
        fail(id, error);
      } finally {
        if (!held) release();
      }
    }
    throw new RoutingError('unavailable', next() ? now() : nextTime());
  }

  return { run, observe, watch, startWorker, status, next, reset, subscribe, refresh, nextTime };
}
