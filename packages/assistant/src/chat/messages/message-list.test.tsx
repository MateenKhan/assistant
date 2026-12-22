import { act, createElement, type ComponentType } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { MessageListSettingsInput } from './message-list-settings';
import { MessageList } from './MessageList';
import type { ChatMessage, MessageBodyProps } from './message-types';

const renders = vi.hoisted(() => new Map<string, number>());

vi.mock('./message-kinds', async (importOriginal) => {
  const original = await importOriginal<typeof import('./message-kinds')>();
  const counted = (kinds: Readonly<Record<string, ComponentType<MessageBodyProps>>>) =>
    Object.fromEntries(
      Object.entries(kinds).map(([kind, Body]) => [
        kind,
        (props: MessageBodyProps) => {
          renders.set(props.message.id, (renders.get(props.message.id) ?? 0) + 1);
          return createElement(Body, props);
        },
      ]),
    );
  const looks = Object.fromEntries(Object.entries(original.LOOK_KINDS).map(([look, kinds]) => [look, counted(kinds)]));
  return { ...original, MESSAGE_KINDS: looks.classic, LOOK_KINDS: looks };
});

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let host: HTMLDivElement;
let root: Root;

const all = (id: string): HTMLElement[] => [...host.querySelectorAll<HTMLElement>(`[data-testid="${id}"]`)];

function must(id: string, scope: ParentNode = host): HTMLElement {
  const element = scope.querySelector<HTMLElement>(`[data-testid="${id}"]`);
  if (!element) throw new Error(`No element with data-testid "${id}"`);
  return element;
}

function show(messages: readonly ChatMessage[], settings?: MessageListSettingsInput, streamingId?: string): void {
  act(() => root.render(createElement(MessageList, { messages, settings, streamingId })));
}

function press(element: HTMLElement): void {
  act(() => element.click());
}

const numbered = (count: number, word: string): string =>
  Array.from({ length: count }, (_, index) => `${word}${index + 1}`).join('\n');

const fence = (language: string, body: string): string => `Here:\n\n\`\`\`${language}\n${body}\n\`\`\`\n`;

beforeEach(() => {
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  renders.clear();
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

describe('untrusted model text', () => {
  it('shows raw HTML and script as text and never as elements', () => {
    const text = 'Hi <script>window.hacked = 1</script> and <b>bold</b> <img src="x" onerror="alert(1)"> end';
    show([{ id: 'a', kind: 'assistant', text }]);
    const markdown = must('markdown');
    expect(markdown.querySelector('script, b, img')).toBeNull();
    expect(markdown.textContent).toContain('<script>window.hacked = 1</script>');
    expect(markdown.textContent).toContain('<b>bold</b>');
    expect((window as { hacked?: number }).hacked).toBeUndefined();
  });

  it('opens safe links in a new tab and drops script links', () => {
    show([{ id: 'a', kind: 'assistant', text: '[good](https://example.com/x) and [bad](javascript:alert(1))' }]);
    const links = [...must('markdown').querySelectorAll('a')];
    expect(links).toHaveLength(1);
    expect(links[0]?.getAttribute('href')).toBe('https://example.com/x');
    expect(links[0]?.getAttribute('target')).toBe('_blank');
    expect(links[0]?.getAttribute('rel')).toContain('noopener');
    expect(must('markdown').textContent).toContain('bad');
  });

  it('renders a GFM table', () => {
    show([{ id: 'a', kind: 'assistant', text: '| a | b |\n| - | - |\n| 1 | 2 |\n' }]);
    expect(must('markdown-table').querySelectorAll('td')).toHaveLength(2);
  });
});

describe('code blocks', () => {
  const longSource = numbered(25, 'const line = ');

  it('folds a block over the threshold and unfolds it', () => {
    show([{ id: 'a', kind: 'assistant', text: fence('ts', longSource) }]);
    const body = must('code-body');
    expect(body.textContent?.split('\n')).toHaveLength(20);
    const fold = must('code-fold');
    expect(fold.getAttribute('aria-label')).toBe('Show all 25 lines');
    press(fold);
    expect(must('code-body').textContent?.split('\n')).toHaveLength(25);
    press(must('code-fold'));
    expect(must('code-body').textContent?.split('\n')).toHaveLength(20);
  });

  it('does not fold a block at the threshold', () => {
    show([{ id: 'a', kind: 'assistant', text: fence('ts', numbered(20, 'x')) }]);
    expect(all('code-fold')).toHaveLength(0);
  });

  it('copies the exact full source even while folded', async () => {
    const writeText = vi.fn(async (_text: string) => undefined);
    show([{ id: 'a', kind: 'assistant', text: fence('ts', longSource) }], { clipboard: { writeText } });
    const copy = must('code-copy');
    await act(async () => copy.click());
    expect(writeText).toHaveBeenCalledWith(longSource);
    expect(must('code-copy').getAttribute('aria-label')).toBe('Copied');
  });

  it('copies a whole message exactly', async () => {
    const writeText = vi.fn(async (_text: string) => undefined);
    const text = 'First **line**\n\n- item';
    show([{ id: 'a', kind: 'assistant', text }], { clipboard: { writeText } });
    await act(async () => must('message-copy').click());
    expect(writeText).toHaveBeenCalledWith(text);
  });

  it('toggles word wrap from the setting default', () => {
    show([{ id: 'a', kind: 'assistant', text: fence('js', 'let a = 1') }], { codeWrap: false });
    expect(must('code-block').dataset.wrap).toBe('off');
    press(must('code-wrap'));
    expect(must('code-block').dataset.wrap).toBe('on');
    expect(must('code-wrap').getAttribute('aria-pressed')).toBe('true');
    press(must('code-wrap'));
    expect(must('code-block').dataset.wrap).toBe('off');
  });

  it('shows a format button only for a language with a formatter', async () => {
    const formatters = { typescript: async (source: string) => source.toUpperCase() };
    show(
      [
        { id: 'a', kind: 'assistant', text: fence('ts', 'let a = 1') },
        { id: 'b', kind: 'assistant', text: fence('json', '{"a":1}') },
      ],
      { formatters },
    );
    const typescript = must('message-a');
    const json = must('message-b');
    expect(json.querySelector('[data-testid="code-format"]')).toBeNull();
    await act(async () => must('code-format', typescript).click());
    expect(must('code-body', typescript).textContent).toBe('LET A = 1');
  });

  it('shows no format button without formatters', () => {
    show([{ id: 'a', kind: 'assistant', text: fence('ts', 'let a = 1') }]);
    expect(all('code-format')).toHaveLength(0);
  });

  it('colours keywords, strings and comments through code roles', () => {
    show([{ id: 'a', kind: 'assistant', text: fence('ts', "const a = 'x'; // note") }]);
    const body = must('code-body');
    expect(body.querySelector('.assistant-code-keyword')?.textContent).toBe('const');
    expect(body.querySelector('.assistant-code-string')?.textContent).toBe("'x'");
    expect(body.querySelector('.assistant-code-comment')?.textContent).toBe('// note');
  });
});

describe('message kinds', () => {
  it('folds a long user message under its first line and a line count', () => {
    const text = `Title line\n${numbered(14, 'row')}`;
    show([{ id: 'u', kind: 'user', text }]);
    expect(must('message-fold-title').textContent).toBe('Title line');
    expect(must('message-fold-count').textContent).toBe('15 lines');
    expect(all('message-text')).toHaveLength(0);
    press(must('message-fold-toggle'));
    expect(must('message-text').textContent).toBe(text);
  });

  it('shows notes, errors with code and reset time, model line and image chips', () => {
    const at = Date.UTC(2026, 11, 16, 9, 30);
    show([
      { id: 'n', kind: 'note', text: 'Gemini was busy, so DeepSeek answered' },
      { id: 'e', kind: 'error', text: 'Daily limit reached', code: 'limit_reached', resetsAt: at },
      { id: 'a', kind: 'assistant', text: 'Done', model: { name: 'DeepSeek V3', credits: 2 } },
      { id: 'u', kind: 'user', text: 'Look', images: [{ url: 'https://example.com/a.png', name: 'a.png' }] },
    ]);
    expect(must('note-message').textContent).toContain('DeepSeek answered');
    expect(must('error-code').textContent).toBe('limit_reached');
    const local = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(at));
    expect(must('error-resets').textContent).toBe(`Resets ${local}`);
    expect(must('message-model').textContent).toContain('DeepSeek V3');
    expect(must('message-model').textContent).toContain('2 credits');
    expect(must('message-image').querySelector('img')?.getAttribute('src')).toBe('https://example.com/a.png');
  });
});

describe('scrolling', () => {
  const geometry = { height: 1000, client: 200 };
  const tops = new WeakMap<Element, number>();
  const isList = (element: Element): boolean => element.getAttribute('data-testid') === 'message-list';

  beforeEach(() => {
    geometry.height = 1000;
    Object.defineProperty(HTMLDivElement.prototype, 'scrollHeight', {
      configurable: true,
      get(this: HTMLDivElement) {
        return isList(this) ? geometry.height : 0;
      },
    });
    Object.defineProperty(HTMLDivElement.prototype, 'clientHeight', {
      configurable: true,
      get(this: HTMLDivElement) {
        return isList(this) ? geometry.client : 0;
      },
    });
    Object.defineProperty(HTMLDivElement.prototype, 'scrollTop', {
      configurable: true,
      get(this: HTMLDivElement) {
        return tops.get(this) ?? 0;
      },
      set(this: HTMLDivElement, value: number) {
        tops.set(this, Math.max(0, Math.min(value, geometry.height - geometry.client)));
      },
    });
  });

  afterEach(() => {
    for (const key of ['scrollHeight', 'clientHeight', 'scrollTop']) {
      Reflect.deleteProperty(HTMLDivElement.prototype, key);
    }
  });

  const messages = (count: number): ChatMessage[] =>
    Array.from({ length: count }, (_, index) => ({ id: `m${index}`, kind: 'assistant', text: `Message ${index}` }));

  function scrollTo(top: number): void {
    const list = must('message-list');
    list.scrollTop = top;
    act(() => {
      list.dispatchEvent(new Event('scroll'));
    });
  }

  it('sticks to the newest, counts new messages while scrolled up, and clears at the bottom', () => {
    const list = messages(6);
    show(list.slice(0, 3));
    expect(must('message-list').scrollTop).toBe(800);
    expect(all('message-list-newest')).toHaveLength(0);
    scrollTo(100);
    expect(must('message-list-newest').getAttribute('aria-label')).toBe('Go to newest');
    expect(all('message-list-newest-count')).toHaveLength(0);
    geometry.height = 1400;
    show(list.slice(0, 5));
    expect(must('message-list').scrollTop).toBe(100);
    expect(must('message-list-newest-count').textContent).toBe('2');
    expect(must('message-list-newest').getAttribute('aria-label')).toBe('Go to newest, 2 new');
    show(list);
    expect(must('message-list-newest-count').textContent).toBe('3');
    scrollTo(1200);
    expect(all('message-list-newest')).toHaveLength(0);
    geometry.height = 1600;
    show([...list, { id: 'm6', kind: 'assistant', text: 'Next' }]);
    expect(must('message-list').scrollTop).toBe(1400);
  });

  it('goes to the newest when the button is pressed', () => {
    const list = messages(4);
    show(list.slice(0, 2));
    scrollTo(0);
    show(list);
    press(must('message-list-newest'));
    expect(must('message-list').scrollTop).toBe(800);
    expect(all('message-list-newest')).toHaveLength(0);
  });
});

describe('streaming', () => {
  const looks: [string, () => MessageListSettingsInput | undefined][] = [
    ['the plain look', () => undefined],
    ['the window look', () => ({ look: 'window' })],
    ['the window look with its parts set', () => ({ look: 'window', answerAllows: { code: false }, labels: { stopped: 'Stopped.' }, codeLanguages: ['json'] })],
  ];

  it.each(looks)('re-renders only the streaming message when a token is appended, in %s', (_name, settingsOf) => {
    const settled: ChatMessage[] = [
      { id: 'u1', kind: 'user', text: 'Question' },
      { id: 'a1', kind: 'assistant', text: 'Answer' },
      { id: 'n1', kind: 'note', text: 'Switched model' },
    ];
    let streaming: ChatMessage = { id: 'a2', kind: 'assistant', text: 'Str' };
    show([...settled, streaming], settingsOf(), 'a2');
    expect(Object.fromEntries(renders)).toEqual({ u1: 1, a1: 1, n1: 1, a2: 1 });
    renders.clear();
    for (const token of ['eam', 'ing', ' on']) {
      streaming = { ...streaming, text: streaming.text + token };
      show([...settled, streaming], settingsOf(), 'a2');
    }
    expect(Object.fromEntries(renders)).toEqual({ a2: 3 });
    expect(must('message-a2').textContent).toContain('Streaming on');
  });

  it('keeps settled messages still when the answer ends and its actions appear', () => {
    const messages: ChatMessage[] = [
      { id: 'u1', kind: 'user', text: 'Question' },
      { id: 'a1', kind: 'assistant', text: 'Answer' },
      { id: 'a2', kind: 'assistant', text: 'Streaming on' },
    ];
    show(messages, { look: 'window' }, 'a2');
    renders.clear();
    show(messages, { look: 'window' });
    expect(Object.fromEntries(renders)).toEqual({ a2: 1 });
  });

  it('draws every message again when a setting really changes', () => {
    const messages: ChatMessage[] = [
      { id: 'u1', kind: 'user', text: 'Question' },
      { id: 'a1', kind: 'assistant', text: 'Answer' },
    ];
    show(messages, { look: 'window', answerAllows: { code: false } });
    renders.clear();
    show(messages, { look: 'window', answerAllows: { code: true } });
    expect(Object.fromEntries(renders)).toEqual({ u1: 1, a1: 1 });
    renders.clear();
    show(messages, { look: 'classic' });
    expect(Object.fromEntries(renders)).toEqual({ u1: 1, a1: 1 });
  });
});
