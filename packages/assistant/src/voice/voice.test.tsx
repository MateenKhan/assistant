import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Composer, type ComposerMessage, type LastAnswer } from '../chat/composer/Composer';
import { COMPOSER_DEFAULTS, type ComposerSettings } from '../chat/composer/composer-settings';
import type { AttachmentsApi } from '../chat/composer/use-attachments';
import { createMicLevels } from './mic-levels';
import { speakableText } from './read-aloud';
import { createPeakRing, createSoundLineFrame, type SoundLineContext } from './sound-line-draw';
import type { Recognition, RecognitionErrorEvent, RecognitionResultEvent, VoiceDevices } from './voice-devices';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const ID = 'box';

class FakeRecognition implements Recognition {
  static made: FakeRecognition[] = [];
  lang = '';
  continuous = false;
  interimResults = false;
  onresult: ((event: RecognitionResultEvent) => void) | null = null;
  onerror: ((event: RecognitionErrorEvent) => void) | null = null;
  onend: (() => void) | null = null;
  started = 0;
  stopped = 0;
  aborted = 0;
  constructor() {
    FakeRecognition.made.push(this);
  }
  start(): void {
    this.started += 1;
  }
  stop(): void {
    this.stopped += 1;
  }
  abort(): void {
    this.aborted += 1;
  }
  say(text: string, isFinal = false): void {
    const result = Object.assign([{ transcript: text }], { isFinal });
    act(() => this.onresult?.({ resultIndex: 0, results: [result] }));
  }
  fail(error: string): void {
    act(() => this.onerror?.({ error }));
  }
}

type FakeTrack = { stop: ReturnType<typeof vi.fn> };

let tracks: FakeTrack[];
let contexts: { close: ReturnType<typeof vi.fn> }[];
let spoken: { text: string; onend: (() => void) | null }[];
let cancelledSpeech: number;
let sent: ComposerMessage[];
let host: HTMLDivElement;
let root: Root;

class FakeAudioContext {
  state = 'running';
  close = vi.fn(() => {
    this.state = 'closed';
    return Promise.resolve();
  });
  constructor() {
    contexts.push(this);
  }
  resume(): Promise<void> {
    return Promise.resolve();
  }
  createMediaStreamSource(): { connect: () => void } {
    return { connect: () => undefined };
  }
  createAnalyser(): { fftSize: number; getByteTimeDomainData: (target: Uint8Array) => void } {
    return {
      fftSize: 512,
      getByteTimeDomainData: (target) => {
        for (let index = 0; index < target.length; index += 1) target[index] = 128 + (index % 64);
      },
    };
  }
}

function devices(overrides: Partial<VoiceDevices> = {}): VoiceDevices {
  return {
    recognition: FakeRecognition,
    getUserMedia: async () => {
      const made: FakeTrack[] = [{ stop: vi.fn() }, { stop: vi.fn() }];
      tracks.push(...made);
      return { getTracks: () => made } as unknown as MediaStream;
    },
    audioContext: FakeAudioContext as unknown as VoiceDevices['audioContext'],
    synthesis: {
      speak: (utterance: { text: string; onend: (() => void) | null }) => spoken.push(utterance),
      cancel: () => {
        cancelledSpeech += 1;
      },
      getVoices: () => [],
    } as unknown as SpeechSynthesis,
    makeUtterance: (text) => ({ text, lang: '', voice: null, onend: null }) as unknown as SpeechSynthesisUtterance,
    ...overrides,
  };
}

const attachments: AttachmentsApi = { attachments: [], refusals: [], add: () => undefined, remove: () => undefined, clear: () => undefined };

function mount(kit: VoiceDevices, settings: Partial<ComposerSettings> = {}, lastAnswer?: LastAnswer): void {
  act(() => {
    root.render(
      <Composer
        settings={{ ...COMPOSER_DEFAULTS, ...settings }}
        busy={false}
        attachments={attachments}
        onSend={(message) => sent.push(message)}
        onStop={() => undefined}
        lastAnswer={lastAnswer}
        voiceDevices={kit}
        data-testid={ID}
      />,
    );
  });
}

function find(id: string): HTMLElement | null {
  return host.querySelector<HTMLElement>(`[data-testid="${id}"]`);
}

function must(id: string): HTMLElement {
  const element = find(id);
  if (!element) throw new Error(`No element with data-testid "${id}"`);
  return element;
}

function click(id: string): void {
  act(() => must(id).click());
}

async function flush(): Promise<void> {
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });
}

function latest(): FakeRecognition {
  const made = FakeRecognition.made[FakeRecognition.made.length - 1];
  if (!made) throw new Error('No recognition was started');
  return made;
}

beforeEach(() => {
  FakeRecognition.made = [];
  tracks = [];
  contexts = [];
  spoken = [];
  cancelledSpeech = 0;
  sent = [];
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('speaking to the message box', () => {
  it('shows the interim words in the box while listening', () => {
    mount(devices());
    click(`${ID}-mic`);
    latest().say('two door wardrobe');
    expect(must(`${ID}-voice-words`).textContent).toBe('two door wardrobe');
  });

  it('sends once after 1,500 ms without a new result', () => {
    vi.useFakeTimers();
    mount(devices());
    click(`${ID}-mic`);
    latest().say('make it');
    act(() => vi.advanceTimersByTime(1000));
    latest().say('make it taller');
    act(() => vi.advanceTimersByTime(1499));
    expect(sent).toHaveLength(0);
    act(() => vi.advanceTimersByTime(1));
    expect(sent.map((message) => message.text)).toEqual(['make it taller']);
    act(() => vi.advanceTimersByTime(5000));
    act(() => latest().onend?.());
    expect(sent).toHaveLength(1);
    expect(find(`${ID}-voice`)).toBeNull();
  });

  it('cancel sends nothing', () => {
    vi.useFakeTimers();
    mount(devices());
    click(`${ID}-mic`);
    latest().say('never mind');
    click(`${ID}-voice-cancel`);
    act(() => vi.advanceTimersByTime(5000));
    expect(sent).toHaveLength(0);
    expect(latest().aborted).toBe(1);
  });

  it('stop and send releases every microphone track and closes the audio context', async () => {
    mount(devices());
    click(`${ID}-mic`);
    await flush();
    expect(tracks).toHaveLength(2);
    latest().say('done');
    click(`${ID}-voice-send`);
    expect(sent.map((message) => message.text)).toEqual(['done']);
    expect(tracks.every((track) => track.stop.mock.calls.length === 1)).toBe(true);
    expect(contexts.map((context) => context.close.mock.calls.length)).toEqual([1]);
  });

  it('leaving the page while listening releases the microphone', async () => {
    mount(devices());
    click(`${ID}-mic`);
    await flush();
    act(() => root.unmount());
    root = createRoot(host);
    expect(tracks.every((track) => track.stop.mock.calls.length === 1)).toBe(true);
    expect(contexts[0]?.close).toHaveBeenCalledTimes(1);
  });

  it('a browser without speech recognition keeps the mic and says why', () => {
    mount(devices({ recognition: null }));
    click(`${ID}-mic`);
    expect(must(`${ID}-voice-problem`).textContent).toContain('Chrome, Edge or Safari, or type your message');
    expect(find(`${ID}-mic`)).not.toBeNull();
    expect(find(`${ID}-voice`)).toBeNull();
  });

  it('a blocked microphone says how to allow it', () => {
    mount(devices());
    click(`${ID}-mic`);
    latest().fail('not-allowed');
    expect(must(`${ID}-voice-problem`).textContent).toContain('Allow it from the lock or settings icon beside the address');
    expect(sent).toHaveLength(0);
  });

  it('shows the listening pulse, not bars, when the microphone levels cannot be read', async () => {
    mount(devices({ getUserMedia: () => Promise.reject(new Error('busy')) }));
    click(`${ID}-mic`);
    await flush();
    expect(find(`${ID}-voice-pulse`)).not.toBeNull();
    expect(find(`${ID}-voice-line`)).toBeNull();
  });
});

describe('reading the answer aloud', () => {
  it('skips code blocks with a short spoken note', () => {
    const text = speakableText('Use **two** doors.\n\n```ts\nconst width = 600;\n```\n\nSee [the guide](https://x.test).', 'Code skipped.');
    expect(text).toBe('Use two doors. Code skipped. See the guide.');
    expect(text).not.toContain('600');
  });

  it('hands free reads a finished answer aloud, then listens again', () => {
    const kit = devices();
    mount(kit, { handsFree: true }, { id: 'a1', text: 'Partly', done: false });
    expect(spoken).toHaveLength(0);
    mount(kit, { handsFree: true }, { id: 'a1', text: 'Three doors.\n\n```\nx = 1\n```', done: true });
    expect(spoken.map((utterance) => utterance.text).join(' ')).toBe('Three doors. Code skipped.');
    expect(FakeRecognition.made).toHaveLength(0);
    act(() => spoken[spoken.length - 1]?.onend?.());
    expect(latest().started).toBe(1);
    expect(find(`${ID}-voice`)).not.toBeNull();
    mount(kit, { handsFree: true }, { id: 'a1', text: 'Three doors.', done: true });
    expect(FakeRecognition.made).toHaveLength(1);
  });

  it('starting to talk stops the reading', () => {
    const kit = devices();
    mount(kit, { readAloud: 'always' }, { id: 'a0', text: '', done: false });
    mount(kit, { readAloud: 'always' }, { id: 'a2', text: 'A long answer.', done: true });
    expect(find(`${ID}-stop-reading`)).not.toBeNull();
    const before = cancelledSpeech;
    click(`${ID}-mic`);
    expect(cancelledSpeech).toBeGreaterThan(before);
    expect(find(`${ID}-stop-reading`)).toBeNull();
  });
});

describe('the sound line', () => {
  it('allocates nothing inside a frame', async () => {
    contexts = [];
    tracks = [];
    const levels = createMicLevels(devices());
    expect(await levels.open()).toBe(true);
    const context: SoundLineContext = {
      fillStyle: '',
      globalAlpha: 1,
      clearRect: () => undefined,
      fillRect: () => undefined,
      beginPath: () => undefined,
      fill: () => undefined,
      roundRect: () => undefined,
    };
    const ring = createPeakRing();
    const frame = createSoundLineFrame(context, ring, { width: 600, height: 80, ratio: 2, colour: 'blue' }, levels.peak, 50);
    const made = { count: 0 };
    const watch = <T extends object>(target: T): T =>
      new Proxy(target, {
        construct: (inner, args) => ((made.count += 1), Reflect.construct(inner as never, args)),
        apply: (inner, self, args) => ((made.count += 1), Reflect.apply(inner as never, self, args)),
      });
    const real = { Float32Array, Uint8Array, Array };
    Object.assign(globalThis, { Float32Array: watch(Float32Array), Uint8Array: watch(Uint8Array), Array: watch(Array) });
    try {
      for (let time = 0; time < 2000; time += 16) frame(time);
    } finally {
      Object.assign(globalThis, real);
    }
    expect(made.count).toBe(0);
    expect(ring.count).toBeGreaterThan(30);
    expect(ring.values[0]).toBeGreaterThan(0);
    levels.release();
  });
});
