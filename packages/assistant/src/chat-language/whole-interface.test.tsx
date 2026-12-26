import { IDBFactory } from 'fake-indexeddb';
import { act, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createStore } from 'zustand/vanilla';
import type { Change, Proposal } from '../actions/action-types';
import { createApplySession } from '../actions/apply-session';
import type { ChatTransport } from '../browser/keys/chat-transport';
import type { KeyVerdict } from '../browser/keys/key-check';
import { createKeyVault, type KeyVault } from '../browser/keys/key-vault';
import { CardList } from '../cards/CardList';
import cardsEnglish from '../cards/languages/en.json';
import type { ChatErrorCode, ChatEvent } from '../chat-events';
import { ChangeCards } from '../chat/changes/ChangeCards';
import { Composer } from '../chat/composer/Composer';
import { COMPOSER_DEFAULTS } from '../chat/composer/composer-settings';
import { useAttachments } from '../chat/composer/use-attachments';
import { MessageList } from '../chat/messages/MessageList';
import type { ChatMessage, MessageLook } from '../chat/messages/message-types';
import { AssistantPanel, type AssistantPanelProps, type MessagesView } from '../chat/panel/AssistantPanel';
import type { PanelChatsState } from '../chat/panel/panel-chats';
import type { AiSettingsProps } from '../chat/settings/AiSettings';
import { VOICE_LANGUAGES } from '../chat/settings/voice-languages';
import { WINDOW_LABELS } from '../chat/window/window-settings';
import type { CompareEvent } from '../compare/compare-events';
import { CompareView } from '../compare/CompareView';
import compareEnglish from '../compare/languages/en.json';
import type { LanguageFile } from '../language/language-file';
import { LanguageScope } from '../language/LanguageScope';
import controlsEnglish from '../ui/languages/en.json';
import type { VoiceDevices } from '../voice/voice-devices';
import { VOICE_DEFAULTS } from '../voice/voice-settings';
import english from './languages/en.json';
import hindi from './languages/hi.json';

const OPEN = '⟦';
const CLOSE = '⟧';
const MARKED: LanguageFile = {
  version: 1,
  language: 'el',
  strings: Object.fromEntries(
    [english, controlsEnglish, cardsEnglish, compareEnglish].flatMap((file) => Object.entries(file.strings).map(([key, text]) => [key, `${OPEN}${text}${CLOSE}`])),
  ),
};
const LANGUAGES = [MARKED];
const TEXT_ATTRIBUTES = ['aria-label', 'aria-description', 'title', 'placeholder', 'alt'];
const NAMES = /Gemini|Claude|OpenAI|DeepSeek|Markdown|JSON|(?:gemini|claude|gpt|deepseek)-[\w.-]+|\b[kM]B\b/g;

let host: HTMLDivElement;
let root: Root;
let seen: Set<string>;

function withoutMarked(text: string): string {
  let rest = text;
  for (let next = rest.replace(/⟦[^⟦⟧]*⟧/g, ''); next !== rest; next = rest.replace(/⟦[^⟦⟧]*⟧/g, '')) rest = next;
  return rest;
}

function textsIn(element: Element): string[] {
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
  const texts: string[] = [];
  while (walker.nextNode()) texts.push(walker.currentNode.textContent ?? '');
  for (const child of element.querySelectorAll('*')) {
    for (const name of TEXT_ATTRIBUTES) texts.push(child.getAttribute(name) ?? '');
    if (child instanceof HTMLInputElement && child.type !== 'radio' && child.type !== 'file') texts.push(child.value);
  }
  return texts;
}

function fixedIn(element: Element): string[] {
  const texts = textsIn(element);
  for (const text of texts) if (text.includes(OPEN)) seen.add(text);
  return texts.filter((text) => /[A-Za-z]/.test(withoutMarked(text).replace(NAMES, '')));
}

const find = (id: string): HTMLElement | null => host.querySelector<HTMLElement>(`[data-testid="${id}"]`);

function must(id: string): HTMLElement {
  const element = find(id);
  if (!element) throw new Error(`No element with data-testid "${id}" among ${[...host.querySelectorAll('[data-testid]')].map((at) => at.getAttribute('data-testid')).join(' ')}`);
  return element;
}

const settle = (): Promise<void> => act(async () => void (await new Promise((resolve) => setTimeout(resolve, 0))));

async function press(id: string): Promise<void> {
  await act(async () => must(id).click());
  await settle();
}

async function type(id: string, text: string, key?: string): Promise<void> {
  const field = must(id) as HTMLTextAreaElement | HTMLInputElement;
  const kind = field instanceof HTMLTextAreaElement ? HTMLTextAreaElement : HTMLInputElement;
  act(() => {
    Object.getOwnPropertyDescriptor(kind.prototype, 'value')?.set?.call(field, text);
    field.dispatchEvent(new Event('input', { bubbles: true }));
  });
  if (key) act(() => void field.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })));
  await settle();
}

async function appears(id: string): Promise<void> {
  for (let turn = 0; turn < 50 && !find(id); turn += 1) await settle();
  must(id);
}

const clean = (): void => expect(fixedIn(host)).toEqual([]);

function show(children: ReactNode, languages: readonly LanguageFile[] = LANGUAGES): void {
  act(() => root.render(<LanguageScope languages={languages}>{children}</LanguageScope>));
}

const answering = (...events: ChatEvent[]): ChatTransport => ({
  async *send() {
    yield* events;
  },
});

const LINES = Array.from({ length: 40 }, (_, line) => `α${line}`).join('\n');
const MESSAGES: readonly ChatMessage[] = [
  { id: '1', kind: 'user', text: 'α'.repeat(2000), at: 0 },
  { id: '2', kind: 'user', text: LINES, at: 0 },
  { id: '3', kind: 'assistant', text: `αβγ\n\n\`\`\`ts\n${LINES}\n\`\`\`\n`, model: { name: 'μ', credits: 2 }, sources: [{ id: 's', title: 'σ', link: '/s' }], at: 0 },
  { id: '4', kind: 'note', text: 'ν' },
  { id: '5', kind: 'error', text: 'ε', resetsAt: '2026-01-02T03:04:05Z' },
  { id: '6', kind: 'notice', text: 'ν', notice: { reason: 'λ', suggestions: ['ερώτηση'] } },
  { id: '7', kind: 'assistant', text: 'τέλος', stopped: true, helpful: true, model: { name: 'μ', credits: 1 } },
];
const ACTIONS = { onFeedback: () => undefined, onAnswerAgain: () => undefined, onEditQuestion: () => undefined };

const CHANGES: Change[] = ['α', 'β', 'γ'].map((label) => ({ id: label, action: 'x', args: {}, label, before: '1', after: '2' }));
const PROPOSAL: Proposal = { changes: CHANGES, assumptions: ['υ'], openQuestions: ['ε;'], understoodWithoutAI: true };

function aiSettings(vault: KeyVault, verdict: KeyVerdict = 'works'): AiSettingsProps {
  return {
    vault,
    keyCheck: { checkSaved: async () => ({ verdict }) as never },
    credits: { freeToday: { left: 2, of: 5 }, plan: { left: 9 }, bought: { left: 1 }, models: [{ id: 'm', name: 'μ', creditsPerMessage: 1 }, { id: 'n', name: 'ν', creditsPerMessage: 2 }] },
    onChange: () => undefined,
  };
}

const savedChats = (more: Partial<PanelChatsState> = {}) =>
  createStore<PanelChatsState>()(() => ({
    chats: [
      { id: 'a', name: 'α', title: 'τ', lastUsedAt: Date.now() },
      { id: 'b', name: '', lastUsedAt: Date.now() - 86_400_000, pinned: false },
      { id: 'c', name: 'γ', lastUsedAt: 0 },
      { id: 'd', name: 'δ', lastUsedAt: 0, pinned: true },
    ],
    activeId: 'a',
    active: null,
    newChat: () => 'n',
    open: () => undefined,
    rename: () => undefined,
    pin: () => undefined,
    remove: () => undefined,
    clear: () => undefined,
    undoLast: () => undefined,
    info: async () => ({ name: 'α', title: 'τ', summary: 'σ', startedAt: 0, lastUsedAt: 0, questions: 1, answers: 1, models: [{ model: 'μ' }], tokens: { in: 1, out: 2 }, cost: { amount: 1, currency: '₹' }, context: { share: 0.4 } }),
    exportChat: async () => null,
    ...more,
  }));

const renderMessages = (view: MessagesView): ReactNode => (
  <MessageList
    messages={view.messages.map((message) => ({ id: message.id, kind: message.role === 'user' ? 'user' : 'assistant', text: message.content }) as ChatMessage)}
    settings={{ look: view.window ? 'window' : 'classic' }}
    waiting={view.waiting}
    actions={view.actions}
  />
);

function panel(more: Partial<AssistantPanelProps> = {}): ReactNode {
  return <AssistantPanel transport={answering({ type: 'text', delta: 'απάντηση' }, { type: 'done' })} renderMessages={renderMessages} languages={LANGUAGES} {...more} />;
}

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  seen = new Set();
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

describe('the whole interface in another language', () => {
  it('is read by a check that sees a text outside the files', () => {
    show(<button type="button" aria-label="Close">{`${OPEN}Send ${OPEN}a file${CLOSE}${CLOSE} now`}</button>);
    expect(fixedIn(host)).toEqual([`${OPEN}Send ${OPEN}a file${CLOSE}${CLOSE} now`, 'Close']);
  });

  it('shows the chat window, its list, menus, info and undo with no fixed text', async () => {
    const element = panel({ window: { chats: savedChats(), settings: { examples: ['ερώτηση'], tabsAtStart: 4 }, onClose: () => undefined, onSize: () => undefined, context: 0.9 } });
    act(() => root.render(element));
    await settle();
    clean();
    await press('assistant-panel-header-list');
    clean();
    await press('assistant-panel-list-more-d');
    clean();
    await type('assistant-panel-list-search', 'ω');
    clean();
    await press('assistant-panel-header-more');
    clean();
    await press('assistant-panel-header-more-menu-info');
    clean();
    expect(seen.size).toBeGreaterThan(40);
  });

  it.each<[string, string]>([
    ['rename', 'assistant-panel-header-rename'],
    ['delete', 'assistant-panel-undo'],
  ])('shows %s from the menu with no fixed text', async (item, shown) => {
    act(() => root.render(panel({ window: { chats: savedChats() } })));
    await press('assistant-panel-header-more');
    await press(`assistant-panel-header-more-menu-${item}`);
    must(shown);
    clean();
  });

  it.each(['full', 'unavailable', 'saved'] as const)('shows the saving line "%s" with no fixed text', async (state) => {
    act(() => root.render(panel({ window: { chats: savedChats({ saving: { state, previewsLeftOut: true } }) } })));
    await settle();
    must('assistant-panel-saving');
    clean();
  });

  it.each<ChatErrorCode>(['not_signed_in', 'daily_limit', 'not_configured', 'no_key', 'cards_only', 'key_refused', 'offline', 'provider_down'])(
    'shows the notice for "%s" with no fixed text',
    async (code) => {
      const vault = createKeyVault({ indexedDB: new IDBFactory(), databaseName: 'words' });
      act(() => root.render(panel({ transport: answering({ type: 'error', code, resetsAt: '2026-01-02T03:04:05Z' }), onSignIn: () => undefined, aiSettings: aiSettings(vault) })));
      await type('assistant-panel-composer-input', 'ερώτηση', 'Enter');
      expect(must('assistant-panel-notice-title').textContent).toContain(OPEN);
      clean();
    },
  );

  it('shows the AI settings and every step of a key with no fixed text', async () => {
    const vault = createKeyVault({ indexedDB: new IDBFactory(), databaseName: 'words' });
    act(() => root.render(panel({ aiSettings: aiSettings(vault, 'quota') })));
    await press('assistant-panel-settings');
    clean();
    await press('ai-settings-keys-openai-add');
    clean();
    await press('ai-settings-keys-openai-save');
    expect(must('ai-settings-keys-openai-problem').textContent).toBe(`${OPEN}The key is empty.${CLOSE}`);
    (must('ai-settings-keys-openai-field') as HTMLInputElement).value = '0'.repeat(40);
    await press('ai-settings-keys-openai-save');
    await appears('ai-settings-keys-openai-check');
    await press('ai-settings-keys-openai-check');
    await appears('ai-settings-keys-openai-verdict');
    expect(must('ai-settings-keys-openai-verdict').textContent).toBe(`${OPEN}Quota used up${CLOSE}`);
    clean();
    await press('ai-settings-keys-openai-remove');
    clean();
    act(() => must('ai-settings-quiet-input').focus());
    clean();
    await type('ai-settings-quiet-input', 'ω');
    expect(must('ai-settings-quiet-empty').textContent).toBe(`${OPEN}No match${CLOSE}`);
    expect(seen.size).toBeGreaterThan(50);
  });

  it.each<[string, boolean]>([
    ['a conversation', false],
    ['voice typing', true],
  ])('shows the voice settings of %s and every language in them with no fixed text', async (_, dictationOnly) => {
    const vault = createKeyVault({ indexedDB: new IDBFactory(), databaseName: 'words' });
    act(() => root.render(panel({ aiSettings: { ...aiSettings(vault), settings: { voice: { dictationOnly } } } })));
    await press('assistant-panel-settings');
    clean();
    act(() => must('ai-settings-language-input').focus());
    expect(host.querySelectorAll('[data-testid^="ai-settings-language-option-"]')).toHaveLength(VOICE_LANGUAGES.length + 1);
    expect(must('ai-settings-language-option-ta-IN').textContent).toBe(`${OPEN}தமிழ் (Tamil)${CLOSE}`);
    clean();
  });

  it('shows the search of the app with no fixed text', async () => {
    const entries = ['tool', 'setting', 'steps', 'word', 'page', 'x'].map((kind) => ({ id: kind, kind, title: 'ράφι', href: '#' }));
    act(() => root.render(panel({ search: { entries: entries as never } })));
    await press('assistant-panel-search-toggle');
    await type('assistant-panel-composer-input', 'ράφι', 'Enter');
    expect(host.querySelectorAll('[data-testid="assistant-panel-search-row"]')).toHaveLength(6);
    clean();
    await type('assistant-panel-composer-input', 'ξξξξξ', 'Enter');
    must('assistant-panel-search-nothing');
    clean();
  });

  it.each<MessageLook>(['classic', 'window'])('shows every kind of message in the %s look with no fixed text', async (look) => {
    show(<MessageList messages={MESSAGES} settings={{ look, showTime: true, showModelLine: true, formatters: { ts: async (source) => source } }} actions={ACTIONS} onAsk={() => undefined} waiting="…" />);
    await settle();
    expect(host.querySelectorAll('[data-testid^="message-"]').length).toBeGreaterThan(7);
    expect(fixedIn(host).filter((text) => text !== 'ts' && text !== 'TypeScript')).toEqual([]);
    if (look === 'window') {
      await press('message-edit');
      must('message-editor');
      expect(fixedIn(host).filter((text) => text !== 'ts' && text !== 'TypeScript')).toEqual([]);
    }
  });

  it('shows pictures and videos, large, broken and before they are sent, with no fixed text', async () => {
    const images = ['α', 'β'].map((name) => ({ name, url: `blob:${name}` }));
    show(<MessageList messages={[{ id: '1', kind: 'user', text: 'α', images, videos: [{ name: 'γ', url: 'blob:γ' }] }]} />);
    await press('message-image-1-open');
    expect(must('message-media-view-place').textContent).toBe(`${OPEN}2 of 2${CLOSE}`);
    act(() => void must('message-video-0').dispatchEvent(new Event('error')));
    must('message-video-0-problem');
    clean();
    URL.createObjectURL = () => 'blob:δ';
    act(() => root.render(panel({ window: {}, settings: { allowVideos: true } })));
    const picker = must('assistant-panel-composer-attach-input');
    Object.defineProperty(picker, 'files', { value: [new File(['δ'], 'δ', { type: 'video/mp4' }), new File(['δ'], 'δ', { type: 'text/plain' })] });
    act(() => void picker.dispatchEvent(new Event('change', { bubbles: true })));
    must('assistant-panel-composer-video-note');
    clean();
  });

  it('shows proposed changes, applied, failed and undone, with no fixed text', async () => {
    const session = createApplySession(PROPOSAL, {
      apply: async (change) => {
        if (change.id === 'γ') throw new Error('όχι');
        return change.id;
      },
      undo: async () => undefined,
    });
    show(<ChangeCards proposal={PROPOSAL} session={session} settings={{ layout: 'phone', previewOnPhone: true }} />);
    clean();
    await press('changes-approve-α');
    clean();
    await press('changes-keep-α');
    await press('changes-dismiss-β');
    await press('changes-approve-γ');
    clean();
    expect(must('changes-row-γ-status').textContent).toBe(`${OPEN}Failed${CLOSE}`);
  });

  it('shows the composer with refused files, a mention list and the microphone with no fixed text', async () => {
    const devices = {
      recognition: class {
        start(): void {}
        stop(): void {}
        abort(): void {}
      },
      getUserMedia: async () => Promise.reject(new Error('')),
      makeUtterance: () => ({}),
    } as unknown as VoiceDevices;
    function Box() {
      const settings = { ...COMPOSER_DEFAULTS, look: 'window', showAttach: true, showMention: true, voiceOn: true, hideMicWhenUnsupported: false } as const;
      const files = useAttachments(settings);
      return <Composer settings={settings} busy={false} attachments={files} mentions={[{ id: 'm', name: 'μ' }]} onSend={() => undefined} onStop={() => undefined} voiceDevices={devices} data-testid="box" />;
    }
    show(<Box />);
    clean();
    await type('box-input', '@');
    must('box-mentions');
    clean();
    await press('box-mic');
    must('box-voice');
    clean();
  });

  it('shows voice typing, listening and finishing, with no fixed text', async () => {
    const devices = {
      recognition: class {
        start(): void {}
        stop(): void {}
        abort(): void {}
      },
    } as unknown as VoiceDevices;
    function Box() {
      const settings = { ...COMPOSER_DEFAULTS, voiceOn: true, dictationOnly: true };
      const files = useAttachments(settings);
      return <Composer settings={settings} busy={false} attachments={files} onSend={() => undefined} onStop={() => undefined} voiceDevices={devices} data-testid="box" />;
    }
    show(<Box />);
    await press('box-mic');
    expect(must('box-voice-words').textContent).toBe(`${OPEN}Listening${CLOSE}`);
    expect(must('box-voice-accept').getAttribute('aria-label')).toBe(`${OPEN}Stop and add to your message${CLOSE}`);
    clean();
    await press('box-voice-accept');
    expect(must('box-voice-words').textContent).toBe(`${OPEN}Finishing${CLOSE}`);
    clean();
  });

  it('shows the models side by side with no fixed text', async () => {
    const events: CompareEvent[] = [
      { type: 'models', leader: 'a', models: ['a', 'b', 'c'].map((id, costRank) => ({ id, provider: 'π', label: 'μ', costRank })) },
      { type: 'text', model: 'a', part: 'answer', delta: 'απάντηση' },
      { type: 'usage', model: 'a', part: 'answer', inputTokens: 1, outputTokens: 1, credits: 2 },
      { type: 'finish', model: 'a', part: 'answer' },
      { type: 'error', model: 'b', part: 'answer', code: 'daily_limit' },
      { type: 'start', model: 'a', part: 'combined' },
      { type: 'text', model: 'a', part: 'combined', delta: 'όλα' },
      { type: 'finish', model: 'a', part: 'combined' },
      { type: 'done' },
    ];
    show(
      <CompareView
        transport={{
          async *send() {
            yield* events;
          },
        }}
      />,
    );
    await type('compare-input', 'ερώτηση');
    await press('compare-send');
    expect(must('compare-cards').childElementCount).toBe(3);
    clean();
  });

  it('gives the cards the language around them', () => {
    const cards = Array.from({ length: 6 }, (_, at) => ({ id: `k${at}`, title: 'κ', tone: 'danger', price: { amount: 5, currency: 'INR', was: 9 }, steps: ['α', 'β'], link: '/κ', actions: [{ id: 'x', label: 'ω', main: true }] }));
    show(<CardList cards={cards} />);
    expect(must('answer-cards').getAttribute('lang')).toBe('el');
    clean();
  });
});

describe('languages given to the panel', () => {
  const HINDI = hindi as LanguageFile;

  it('change the words, the language and the direction, and change back', async () => {
    act(() => root.render(panel({ languages: [HINDI] })));
    const field = (): HTMLTextAreaElement => must('assistant-panel-composer-input') as HTMLTextAreaElement;
    expect(field().placeholder).toBe('कुछ भी पूछें');
    expect(must('assistant-panel').getAttribute('lang')).toBe('hi');
    expect(must('assistant-panel').getAttribute('dir')).toBe('ltr');
    act(() => root.render(panel({ languages: [{ version: 1, language: 'ur', strings: { 'composer.placeholder': 'کچھ بھی پوچھیں' } }] })));
    expect(field().placeholder).toBe('کچھ بھی پوچھیں');
    expect(must('assistant-panel').getAttribute('dir')).toBe('rtl');
    expect(must('assistant-panel-composer-send').getAttribute('aria-label')).toBe('Send');
    act(() => root.render(panel({ languages: undefined })));
    expect(field().placeholder).toBe('Ask anything');
    expect(must('assistant-panel').hasAttribute('dir')).toBe(false);
  });

  it('keep the voice choices of the person, and the words of the language', async () => {
    const vault = createKeyVault({ indexedDB: new IDBFactory(), databaseName: 'words' });
    const chosen = { ...aiSettings(vault), settings: { voice: { ...VOICE_DEFAULTS, dictationOnly: true } } };
    act(() => root.render(panel({ languages: [HINDI], aiSettings: chosen })));
    expect(must('assistant-panel-composer').hasAttribute('data-dictation')).toBe(true);
    expect(must('assistant-panel-composer-mic').getAttribute('aria-label')).toBe('बोलकर संदेश दें');
    await press('assistant-panel-settings');
    expect(must('ai-settings-voice').querySelector('h3')?.textContent).toBe('बोलकर लिखना');
    expect((must('ai-settings-language-input') as HTMLInputElement).value).toBe('ब्राउज़र की भाषा');
    act(() => root.render(panel({ languages: [HINDI], aiSettings: chosen, settings: { dictationOnly: false } })));
    expect(must('assistant-panel-composer').hasAttribute('data-dictation')).toBe(false);
  });

  it('keep what is typed when the language changes', async () => {
    act(() => root.render(panel({ languages: [] })));
    await type('assistant-panel-composer-input', 'μισή');
    act(() => root.render(panel({ languages: [HINDI] })));
    expect((must('assistant-panel-composer-input') as HTMLTextAreaElement).value).toBe('μισή');
  });

  it('give way to a text the app sets itself, but not to a copy of the usual settings', () => {
    act(() =>
      root.render(
        panel({ languages: [HINDI], settings: { ...COMPOSER_DEFAULTS, sendLabel: 'Go' }, window: { chats: savedChats(), onClose: () => undefined, settings: { labels: { ...WINDOW_LABELS, newChat: 'Fresh' } } } }),
      ),
    );
    expect(must('assistant-panel-header-new').getAttribute('aria-label')).toBe('Fresh');
    expect(must('assistant-panel-header-close').getAttribute('aria-label')).toBe('चैट बंद करें');
    expect(must('assistant-panel-composer-send').getAttribute('aria-label')).toBe('Go');
    expect((must('assistant-panel-composer-input') as HTMLTextAreaElement).placeholder).toBe('कुछ भी पूछें');
  });
});
