import { BROWSER_ID, headerNames, type VisitorOptions } from './visitor-options';

function freshId(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

export function safeStorage(): Storage | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

const OS_NAMES = ['Android', 'iPhone', 'iPad', 'CrOS', 'Windows', 'Mac', 'Linux'];

export function deviceSignals(scope: typeof globalThis = globalThis): string {
  const screen = scope.screen;
  const ratio = scope.devicePixelRatio || 1;
  const size = screen ? [screen.width, screen.height].map((side) => Math.round(side * ratio)).sort((a, b) => a - b) : [];
  const agent = scope.navigator?.userAgent ?? '';
  const system = OS_NAMES.find((name) => agent.includes(name)) ?? 'other';
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone ?? '';
  return [
    size.join('x'),
    screen?.colorDepth ?? '',
    scope.navigator?.hardwareConcurrency ?? '',
    scope.navigator?.maxTouchPoints ?? '',
    zone,
    system,
  ].join('|');
}

type StorageLike = Pick<Storage, 'getItem' | 'setItem'>;

export function createVisitor(options: VisitorOptions = {}) {
  const { browser, device } = headerNames(options);
  const key = options.storageKey ?? 'assistant-browser';
  const fingerprint = options.enabled === true && options.fingerprint === true;
  let memory: string | undefined;
  let digest: Promise<string> | undefined;

  function browserId(storage: StorageLike | null = safeStorage()): string {
    if (!options.enabled) return '';
    try {
      const saved = storage?.getItem(key);
      if (saved && BROWSER_ID.test(saved)) return saved;
      const id = memory ?? freshId();
      storage?.setItem(key, id);
      if (!storage) memory = id;
      return id;
    } catch {
      return memory ??= freshId();
    }
  }

  async function deviceHash(): Promise<string> {
    if (!fingerprint) return '';
    return digest ??= crypto.subtle.digest('SHA-256', new TextEncoder().encode(deviceSignals()))
      .then(hash => Array.from(new Uint8Array(hash), byte => byte.toString(16).padStart(2, '0')).join(''));
  }

  async function headers(): Promise<Record<string, string>> {
    if (!options.enabled) return {};
    const id = browserId();
    const hash = await deviceHash().catch(() => '');
    return hash ? { [browser]: id, [device]: hash } : { [browser]: id };
  }

  return { browserId, deviceHash, headers };
}
