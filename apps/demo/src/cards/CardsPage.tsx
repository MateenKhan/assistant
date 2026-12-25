import { CardList, createWords, type CardReply, type LanguageFile, type PressCard } from '@jugaaadi/assistant/cards';
import cardsHindi from '@jugaaadi/assistant/languages/cards.hi.json';
import { useCallback, useMemo, useState } from 'react';
import type { ChatTransport } from '../../../../packages/assistant/src/browser/keys/chat-transport';
import type { AnswerCard } from '../../../../packages/assistant/src/card-data/answer-card';
import { MessageList } from '../../../../packages/assistant/src/chat/messages/MessageList';
import type { ChatMessage } from '../../../../packages/assistant/src/chat/messages/message-types';
import { AssistantPanel, type MessagesView, type PanelWindowInput } from '../../../../packages/assistant/src/chat/panel/AssistantPanel';
import { ThemeScope } from '../../../../packages/assistant/src/theme/ThemeScope';
import { Picker } from '../../../../packages/assistant/src/ui/Picker';
import { Toggle } from '../../../../packages/assistant/src/ui/Toggle';
import answers from './answers.json';
import english from './demo.en.json';
import hindi from './demo.hi.json';
import urdu from './demo.ur.json';

type Answer = { match: string; text: { key: string }; layout: string; cards: unknown };

const ANSWERS: Readonly<Record<string, Answer>> = answers;
const ORDER = ['resize', 'check', 'shelf', 'products'] as const;
const EXAMPLES = ['products', 'shelf', 'check', 'resize'] as const;
const ENGLISH = english as LanguageFile;

const LANGUAGES: Readonly<Record<string, readonly LanguageFile[]>> = {
  en: [ENGLISH],
  hi: [hindi as LanguageFile, cardsHindi as LanguageFile, ENGLISH],
  ur: [urdu as LanguageFile, ENGLISH],
};

const LANGUAGE_OPTIONS = [
  { value: 'en', label: 'English' },
  { value: 'hi', label: 'हिन्दी' },
  { value: 'ur', label: 'اردو' },
];

const MESSAGE_SETTINGS = { look: 'window' } as const;
const PRICE_LOCALE = 'en-IN';
const PRESS_MS = 350;
const params = new URLSearchParams(window.location.search);

const answerTo = (question: string): Answer | undefined =>
  ORDER.map((name) => ANSWERS[name]).find((answer) => answer !== undefined && new RegExp(answer.match, 'i').test(question));

const say = (key: string): CardReply['text'] => ({ key });

const REPLIES: Readonly<Record<string, (card: AnswerCard, data: unknown) => CardReply>> = {
  place: (card) => ({ text: say('placed'), tone: 'good', actions: [{ id: 'take-back', label: { key: 'action.undo' }, icon: 'undo' }, ...(card.actions ?? []).filter((action) => action.ask !== undefined)] }),
  'take-back': (card) => ({ text: say('taken-back'), actions: card.actions }),
  confirm: () => ({ text: say('changed'), tone: 'good', actions: [{ id: 'undo-change', label: { key: 'action.undo' }, icon: 'undo' }] }),
  'undo-change': () => ({ text: say('taken-back'), actions: [] }),
  cancel: () => ({ text: say('cancelled'), actions: [] }),
  show: () => ({
    text: say('which-wardrobe'),
    choices: ['bedroom', 'hall'].map((room) => ({ id: `open-${room}`, label: { key: `wardrobe.${room}` }, icon: 'target' })),
  }),
};

function useDemoTransport(languages: readonly LanguageFile[]): ChatTransport {
  return useMemo(() => {
    const words = createWords(languages, ENGLISH);
    return {
      async *send(messages) {
        const found = answerTo(messages.at(-1)?.content ?? '');
        if (found) yield { type: 'cards', cards: found.cards as readonly AnswerCard[] };
        yield { type: 'text', delta: words.text(found?.text ?? { key: 'fallback' }) };
        yield { type: 'done' };
      },
    };
  }, [languages]);
}

function CardMessages({ view, languages }: Readonly<{ view: MessagesView; languages: readonly LanguageFile[] }>) {
  const { messages, streaming, ask, actions, waiting } = view;
  const press = useCallback<PressCard>(
    async (card, action) => {
      await new Promise((resolve) => setTimeout(resolve, PRESS_MS));
      if (action.id.startsWith('open-')) {
        const words = createWords(languages, ENGLISH);
        return { text: { key: 'shown', values: { place: words.text(action.label) } }, tone: 'good' };
      }
      return REPLIES[action.id]?.(card, action.data);
    },
    [languages],
  );
  const renderCards = useCallback(
    (message: ChatMessage) => {
      const layout = Object.values(ANSWERS).find((answer) => JSON.stringify(answer.cards) === JSON.stringify(message.cards))?.layout === 'grid' ? 'grid' : 'list';
      return <CardList cards={message.cards} languages={languages} settings={{ layout, locale: PRICE_LOCALE }} onPress={press} onAsk={ask} data-testid={`cards-${message.id}`} />;
    },
    [languages, press, ask],
  );
  const shown = useMemo(
    () =>
      (streaming ? [...messages, streaming] : messages).map<ChatMessage>((message) => ({
        id: message.id,
        kind: message.role === 'user' ? 'user' : 'assistant',
        text: message.content,
        ...(message.cards ? { cards: message.cards } : {}),
      })),
    [messages, streaming],
  );
  return (
    <MessageList
      messages={shown}
      streamingId={streaming?.id}
      settings={MESSAGE_SETTINGS}
      actions={actions}
      waiting={waiting}
      renderCards={renderCards}
      onAsk={ask}
      data-testid="cards-messages"
    />
  );
}

export function CardsPage() {
  const [language, setLanguage] = useState(() => (params.get('lang') ?? 'en') in LANGUAGES ? (params.get('lang') ?? 'en') : 'en');
  const [dark, setDark] = useState(params.get('theme') === 'dark');
  const languages = LANGUAGES[language] ?? LANGUAGES.en!;
  const transport = useDemoTransport(languages);
  const mode = dark ? 'dark' : 'light';
  const chatWindow = useMemo<PanelWindowInput>(() => {
    const words = createWords(languages, ENGLISH);
    return { settings: { examples: EXAMPLES.map((name) => words.say(`example.${name}`)) } };
  }, [languages]);
  const renderMessages = useCallback((view: MessagesView) => <CardMessages view={view} languages={languages} />, [languages]);
  return (
    <ThemeScope data-testid="cards-page" mode={mode} className="demo-cards">
      <div className="demo-cards-bar">
        <Picker aria-label="Language" data-testid="cards-language" options={LANGUAGE_OPTIONS} value={language} onChange={setLanguage} />
        <Toggle aria-label="Dark theme" data-testid="cards-dark" checked={dark} onChange={setDark} />
      </div>
      <AssistantPanel transport={transport} renderMessages={renderMessages} mode={mode} window={chatWindow} className="demo-window demo-cards-chat" />
    </ThemeScope>
  );
}
