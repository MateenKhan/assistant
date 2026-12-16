export function fakeNode(): unknown {
  const stored = new Map<PropertyKey, unknown>();
  const proxy: unknown = new Proxy(function node() {}, {
    get: (_target, key) => {
      if (key === 'then') return undefined;
      if (key === 'value' && !stored.has(key)) return 0;
      if (!stored.has(key)) stored.set(key, fakeNode());
      return stored.get(key);
    },
    set: (_target, key, value) => {
      stored.set(key, value);
      return true;
    },
    apply: () => fakeNode(),
  });
  return proxy;
}

export const fakeContexts: FakeAudioContext[] = [];

export class FakeAudioContext {
  state: AudioContextState = 'running';
  currentTime = 0;
  sampleRate = 48000;
  destination = fakeNode();
  constructor() {
    fakeContexts.push(this);
    return new Proxy(this, {
      get: (target, key) => (key in target ? Reflect.get(target, key) : fakeNode()),
    });
  }
  resume(): Promise<void> {
    return Promise.resolve();
  }
  close(): Promise<void> {
    this.state = 'closed';
    return Promise.resolve();
  }
}

export class QuietObserver {
  observe(): void {}
  unobserve(): void {}
  disconnect(): void {}
}
