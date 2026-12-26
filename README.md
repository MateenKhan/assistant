# @jugaaadi/assistant

An in-app AI assistant for React 18 apps: a chat panel, a Node server part that talks to AI providers, and add-ons that load only when you import them. Almost everything is a setting, colours included.

## Used in Zelva

[Zelva](https://zelva.jugaaadi.com) is an interior design site with a 3D designer, and this assistant is its chat, on the site and in the designer. It answers from Zelva's own help and guide pages, in the person's language, with the steps for the screen they are on, a link to the page, and a button that points to the control.

| Where in Zelva | What the assistant does there |
| --- | --- |
| Wardrobes and cupboards | Answers questions on shelves, doors, finishes and sizes, with the steps for the screen in use and a button that points to the control. |
| Floor plans and rooms | Answers questions on floor plans, room walls and lights, kitchens, bathrooms and other furniture, with a link to the page. |
| Video editor | Answers questions on design videos and the video editor. A change to a film can also be written or spoken, such as "split at 3 seconds"; the video, pictures and sound stay on the device. The video editor of this library runs at [zelva.jugaaadi.com/video-editor](https://zelva.jugaaadi.com/video-editor/). |
| Cut list and prices | Answers questions on cut lists and the price book. |
| Guides | Answers from Zelva's own help and guide pages, in the person's language, and links the page it used. |

Try it: open [zelva.jugaaadi.com](https://zelva.jugaaadi.com) and press the chat button.

## Install & use

```sh
npm install @jugaaadi/assistant
```

React 18 and React DOM 18 are peer dependencies.

### 1. The server part

API keys come only from environment variables: `ANTHROPIC_API_KEY`, `GOOGLE_GENERATIVE_AI_API_KEY`, `OPENAI_API_KEY` and `DEEPSEEK_API_KEY`. Set the ones you use. The chain is tried in order, and a provider without a key is left out.

```ts
import { createServer } from 'node:http';
import { createChatHandler, toNodeHandler } from '@jugaaadi/assistant/server';

const chat = createChatHandler({
  chain: [{ provider: 'anthropic' }, { provider: 'google' }],
  systemPrompt: 'You help people use My App.',
  chatAccess: 'everyone',
});

createServer(toNodeHandler(chat)).listen(8787);
```

By default only signed-in users may chat: pass `authorize(request)`, returning `{ userId, planId }` for a signed-in user or `null`. `chatAccess: 'everyone'` lets anyone chat. The handler takes a `Request` and returns a `Response`, so it also works as is wherever a route does the same.

#### Answer only from your own help pages

Give the chat your own entries (how-tos, guide sections, FAQ answers) and it answers from them only. It shows the entries it used as sources. Junk, off-topic and unknown questions get a short note, with no model call and no charge. Vectors come from any OpenAI-compatible `/v1/embeddings` service and are kept in PostgreSQL with pgvector, so only changed entries are embedded again.

```ts
import pg from 'pg';
import {
  HARRIER_QUERY_PROMPT,
  createChatHandler,
  createHttpEmbedder,
  createKnowledgeSearch,
  createPgVectorStore,
  startKnowledgeSync,
  type KnowledgeEntry,
} from '@jugaaadi/assistant/server';

const entries: KnowledgeEntry[] = [
  { id: 'add-a-shelf', kind: 'how-to', title: 'Add a shelf', text: 'Press the plus button on the Shelves row.', link: '/help/shelves' },
];
const model = 'microsoft/harrier-oss-v1-0.6b';
const questions = createHttpEmbedder({ baseUrlName: 'EMBEDDINGS_BASE_URL', apiKeyName: 'EMBEDDINGS_API_KEY', model, queryPrefix: HARRIER_QUERY_PROMPT });
const rebuild = createHttpEmbedder({ baseUrlName: 'EMBEDDINGS_BASE_URL', apiKeyName: 'EMBEDDINGS_REBUILD_API_KEY', model });
const pool = new pg.Pool();
const store = createPgVectorStore({ query: (sql, params) => pool.query(sql, params) });
const sync = startKnowledgeSync({ entries, embedder: rebuild, store });
const search = createKnowledgeSearch({ entries, vectors: sync.vectors(), embedder: questions });

const chat = createChatHandler({
  chain: [{ provider: 'anthropic' }],
  grounding: { search, embedder: questions, appName: 'My App', offTopicExamples: ['recipe for chicken curry'], exampleQuestions: ['How do I add a shelf?'] },
});
```

The embedding service address and keys are environment variables: `EMBEDDINGS_BASE_URL`, `EMBEDDINGS_API_KEY` for questions, and `EMBEDDINGS_REBUILD_API_KEY` for the background rebuild. `sync.status()` reports how many entries are embedded; until they are, the chat answers by keywords. Once they are, every question runs both searches, by meaning and by keywords, and the two rankings are merged, so a question in another language and one that shares the right words both find their entry. A question counts as off-topic when even the closest entry is far from it in meaning (`offTopicFloor`) or an off-topic example is clearly closer (`offTopicMargin`); with `offTopicExamplesAs: 'query'` the examples are embedded as questions, which suits models that take a question instruction. A search can mark its result `onTopic` to skip that check. The panel shows sources under each answer, and a suggestion row for each example question.

To let people ask in any language, with typos, or with a follow-up such as "and how do I colour it?", add `readQuestion` to the grounding:

```ts
grounding: { search, embedder: questions, appName: 'My App', readQuestion: { about: 'My App, a cupboard designer', featureNames: ['Wardrobe', 'Shelf'] } },
```

The model first reads the question and the last four messages (`earlierTurns`) and writes a short plain English search query. The embedding, the search and the off-topic check use that query. The answer is still written for the question itself, in its own language and script. The step uses the first provider and model of your chain and has 5 seconds (`timeoutMs`). If it fails, is slow or replies with nothing usable, the question itself is searched, so it never blocks an answer. Everything the person typed is fenced as data, and the query is cut at 300 characters. A note for an off-topic or unknown question is translated into the person's language with one more short call; an English question makes no such call, and page titles and links are never changed. The translation has its own larger output limit, enough for a note and three suggestions in a script that uses many tokens. A reply the model stopped for length is never used: the question itself is searched, or the note stays in English. `onMiss` gets the question as typed, plus the `query` that was searched; `suggest` gets the query.

With `readQuestion`, the gate is asked once, before the first model call, so a refused person costs nothing. `afterCall` runs once for each admitted question, with the tokens of every step added together, also when the result is a note, the answer fails or the person leaves in the middle of it. A step that was sent and then timed out or was stopped reports no tokens, so its input tokens are counted as an estimate: one token for every four bytes of the prompt. After a failover the one `afterCall` names the provider and model that answered, and the reading tokens of the first model are counted under it. Without `readQuestion` nothing changes.

### Chat memory

Long chats cost tokens because every question carries the whole transcript again. With `memory` the model gets short notes instead, and the server still keeps no conversation.

```ts
import { createChatHandler } from '@jugaaadi/assistant/server';

export const chat = createChatHandler({
  chain: [{ provider: 'anthropic' }],
  systemPrompt: 'You help people use Acme Notes.',
  grounding: {
    search,
    appName: 'Acme Notes',
    scope: 'note taking, notebooks, sharing and export in Acme Notes',
    readQuestion: { about: 'Acme Notes' },
  },
  memory: {
    settings: { cardsWhole: 2, cardsAsSummary: 3, notesPerTopic: 3 },
  },
});
```

- After each answer the server sends a `turn` event: the topic, the question in English, a note of at most two lines and the pages shown. Store the note in the browser and send all notes back as `notes` with the next question, with `lastAnswerAt`. When the event carries `notes`, replace your list with it: older notes were joined.
- The prompt is ordered so that a provider can cache it: fixed rules first, then earlier turns or notes, then the entries beside the question. `decide` is a pure function of time, topic, sizes and prices; pass your own to change the choice.
- `scope` says in one line what your chat is about. The reading step then answers yes, no or unsure, and a plain no gets a polite note instead of the closest page. Leave it out and nothing changes.
- A first question that was answered before gets the saved answer without a model call. Pass `answerStore: false` to switch that off, or your own store to share it between servers.
- `summary: true` with `notes` returns a summary of at most 50 words.
- Notes and turns from the browser are data: they are cut to size, fenced and never trusted as instructions or for limits.
- `askBack: true` on the grounding asks one short question back when a question has two meanings, misses a piece or contradicts itself, with full questions to tap. `files: true` on the handler takes pictures and PDF files with a question. `pinned` in the request puts chosen pages first.
- Replace any part: `topicOf`, `summaryOf`, `noteOf`, `decide`, `answerStore`, `cacheRows`. All numbers are in `MEMORY_DEFAULTS`.

### 2. The chat panel

```tsx
import '@jugaaadi/assistant/styles.css';
import { useMemo } from 'react';
import { AssistantPanel, MessageList, createServerTransport, type MessagesView } from '@jugaaadi/assistant';

function Messages({ messages, streaming }: MessagesView) {
  const all = streaming ? [...messages, streaming] : messages;
  return <MessageList messages={all.map((message) => ({ id: message.id, kind: message.role, text: message.content }))} streamingId={streaming?.id} />;
}

export function Help() {
  const transport = useMemo(() => createServerTransport({ url: '/api/assistant' }), []);
  return <AssistantPanel transport={transport} renderMessages={Messages} mode="auto" />;
}
```

#### Let people use their own key

```tsx
import { useMemo, useState } from 'react';
import {
  AssistantPanel,
  createBrowserModels,
  createKeyCheck,
  createKeyVault,
  createOwnKeyTransport,
  type AiSettingsInput,
} from '@jugaaadi/assistant';

export function OwnKeyHelp() {
  const [settings, setSettings] = useState<AiSettingsInput>({});
  const parts = useMemo(() => {
    const vault = createKeyVault({ databaseName: 'my-app-keys' });
    const models = createBrowserModels(vault);
    return { vault, transport: createOwnKeyTransport(models), keyCheck: createKeyCheck(vault, models) };
  }, []);
  return (
    <AssistantPanel
      transport={parts.transport}
      renderMessages={Messages}
      aiSettings={{ settings, vault: parts.vault, keyCheck: parts.keyCheck, onChange: setSettings }}
    />
  );
}
```

The key is sealed in the browser's IndexedDB and the browser calls the provider directly. Nothing goes through your server. The default Claude model is `claude-haiku-5-5`.

#### Bring your own key, answered from your entries

Your server matches the question to your entries and pays for nothing else. The person's key pays for the answer, and their browser calls the provider directly.

```ts
import { createGroundingHandler } from '@jugaaadi/assistant/server';

export const ground = createGroundingHandler({
  grounding: { search, embedder: questions, appName: 'My App', exampleQuestions: ['How do I add a shelf?'] },
  authorize: async () => ({ userId: 'u1', planId: 'free' }),
});
```

```ts
import { createBrowserModels, createKeyVault, createOwnKeyTransport, createServerGrounding } from '@jugaaadi/assistant';

const models = createBrowserModels(createKeyVault({ databaseName: 'my-app-keys' }));
const transport = createOwnKeyTransport(models, { ground: createServerGrounding({ url: '/api/assistant/ground' }) });
```

With `withoutKey: 'cards'`, a person with no key saved still gets the best matching entry, as its title, text and the steps for their device, with no model call, and a note offering a key for a written answer. The server answers with the matching entries and sources, or with a note for an off-topic or unknown question, which the browser shows with no model call. If the server cannot be reached, the chat shows an error and never answers without your entries. Junk and bursts are refused on the server as in the chat handler. With Claude Haiku 5.5, the default for a Claude key, thinking is turned off so the whole answer fits the output cap. Other Claude models keep their own thinking.

Pass the same `readQuestion` to `createOwnKeyTransport` to read the question in the browser with the person's own key and chosen model: `createOwnKeyTransport(models, { ground, readQuestion: { about: 'My App' } })`. The query is sent to your grounding route as `query` beside the messages. The route checks it (one line, at most 300 characters) and searches the question itself when it is missing or not valid. `createGroundingHandler` holds no key and never calls a model, so it ignores `readQuestion`. A person with no key saved costs no call at all. For this short step Claude Haiku 5.5 runs with thinking off. Claude Haiku 4.5 and older Claude models do not think unless asked, so they get the same small output limit and no effort setting. Every other current Claude model keeps its own thinking, which on Claude Opus 5.5, Claude Sonnet 5.5 and later cannot be turned off, so those get low effort and a larger output limit that the thinking fits in.

#### Many chats, kept on the person's device

Nothing here runs unless you create the store. Without it the panel keeps one conversation in memory, as before.

```ts
import { createChatsStore, createServerTransport, summaryThrough } from '@jugaaadi/assistant';

const transport = createServerTransport({ url: '/api/assistant' });

export const chats = createChatsStore(transport, {
  app: 'My App',
  appVersion: '2.4.0',
  summarise: summaryThrough(transport),
});

const state = chats.getState();
await state.active?.getState().send({ text: 'How do I add a shelf?' });
state.rename(state.activeId!, 'Shelves');
const hits = await state.search('shelf');
const details = await state.info(state.activeId!);
const file = await state.exportChat(state.activeId!, 'json');
```

`createChatsStore` returns a zustand store. `chats` is the list, pinned first and then by last use, and it never holds messages. `active` is the conversation store of the open chat, the same shape the panel uses today. `busyIds` names the chats whose answer is still being written: an answer goes on when the person opens another chat.

- **Actions:** `newChat`, `open`, `rename`, `pin`, `remove`, `clear`, `undoLast`, `search`, `info`, `exportChat`, `exportAll`, `importChats`, `getDraft`, `setDraft`, `close`. `remove` and `clear` can be undone for `undoMs` (7 seconds); `undo` in the state says what and until when.
- **Names:** a chat is named from the server's `turn` event (one to three words) and gets a title from it. Without that event the name is the first two meaningful words of the first question and the title its first ten words, in any script, also scripts written without spaces. A name the person typed is never changed. A new name comes only when the topic changes. `naming` sets the word counts, the lengths and the words to skip.
- **Where chats are kept:** in their own IndexedDB database (`databaseName`, default `assistant-chats`), never in the key store. `backend: 'memory'` keeps nothing after a reload. `backend` also takes your own object with `heads`, `read`, `write`, `remove`, `scan`, `watch` and `close`, for example one that talks to your server. Two windows of one site write field by field and message by message, so neither overwrites the other, and each shows the other's changes.
- **Limits:** `maxChats` (1,000) and `maxBytes` (50 MB). When the limit is reached, or the browser does not allow saving, chatting goes on, `saving.state` turns to `'full'` or `'unavailable'` and `saving.unsavedIds` names the chats that are not saved. Nothing is deleted to make room; the unsaved chats are written as soon as there is room.
- **Picture previews:** off by default. With `keepPreviews: true` each attached picture is kept as a small redrawn copy (`previewMaxSide` 320 px, `previewMaxBytes` 30 KB) on the file of its question, so a reloaded chat still shows it, and the `.json` export carries it as an optional `preview`. The full picture and the content of any other file are never kept, the redrawn copy holds no camera data, and a preview is never sent to a model. When storage is full, previews are left out first and the words are kept; `saving.previewsLeftOut` says so. `makePreview` replaces how the copy is made.
- **Summary:** `info(id)` returns name, title, summary, topics, start, last use, questions, models, tokens in, from cache, to cache and out, the cost when you give `prices`, and how full the context is. The summary is renewed only when the info is asked for and an answer is newer than it: by one model call through `summarise`, or, with `summaryByModel: false` or no `summarise`, as plain text from the notes with no call.
- **Export and import:** `exportChat(id, 'md' | 'json')` and `exportAll(kind)` return `{ fileName, mime, text }` with a file name that is safe on every system. The `.json` holds everything and `importChats(text)` reads it back, lifting older versions of the format to the current one.

The saved format has a version and a JSON schema, exported as `CHAT_FORMAT_VERSION` and `CHAT_FILE_SCHEMA`. A message holds its text, time, the names and sizes of attached files, whether it was edited, stopped or replaced. An answer also holds provider, model, settings, tokens, seconds to the first word and in all, the sources and cards shown, the search question in English, topic, notice or error code, and whether the person marked it helpful. Times are milliseconds since 1970, UTC. Every object refuses unknown fields: a saved chat never holds a key, an account, an address or a device number.

#### The chat window

The panel also comes as a full chat window: a header, tabs, a list of chats, a quiet question box, plain answers and a composer in one row. It is off until you pass `window`, so existing panels do not change.

```tsx
import { AssistantPanel, MessageList, createChatsStore } from '@jugaaadi/assistant';

const chats = createChatsStore(transport);

<AssistantPanel
  transport={transport}
  window={{ chats, settings: { examples: ['How wide should a walkway be?'] }, onClose: close }}
  renderMessages={(view) => (
    <MessageList messages={toListMessages(view)} settings={{ look: 'window' }} actions={view.actions} waiting={view.waiting} />
  )}
/>
```

- **Parts, each a setting** (`window.settings`): `header`, `tabs`, `list`, `newChat`, `menu` (rename, info, export, clear, delete, settings), `close`, `wider`, `taller`, `emptyChat`, `contextRing` (`'never'`, `'filling'` from `contextRingFrom`, `'always'`), `fullScreenOnPhone`, `backClosesOnPhone`, `shortcuts`. Every text is in `labels`.
- **A new chat is empty:** it shows a greeting for the time of day (good morning, afternoon or evening, and "Working late?" at night), one quiet line, and the question box, which stands in the middle on a wide window until the first question. `assistantName` puts a name above the greeting, `personName` greets the person by name, and `examples` adds up to `maxExamples` example questions; all three start empty. `greeting: false` and `emptyChatInMiddle: false` switch the two parts off.
- **Widths:** on a wide window the open chats are tabs with a close cross; they shrink to a least width and then scroll inside their row. From `listBesideFromPx` the list of chats stands beside the chat; below it, and on a phone, it covers the chat. Closing a tab does not delete the chat; delete is in the menu and can be undone.
- **Chats:** pass the store from `createChatsStore` as `window.chats`. The window draws its list (search, pinned, today, yesterday, earlier), rename, pin, delete and clear with Undo, info and export, and a line when the device is full or does not allow saving. Without `chats` the window shows one chat.
- **Messages:** `MessageList` with `look: 'window'` draws the question in a soft box and the answer as plain text, with copy, answer again, helpful and not helpful under an answer, and edit and copy under a question. A long question shows its first lines with a fade and opens by one press. `answerAllows` (`lists`, `tables`, `code`, `images`, `links`) says what an answer may hold: a part that is off is never drawn, also when the model sends it. Your own message view works too: `renderMessages` gets `actions` and `waiting`.
- **Question box** (`settings`): `showAttach` and `allowFiles`, `maxFiles`, `acceptedKinds`, `shrinkPicturesToPx` (a picture is made smaller in the browser before sending), `showMention` and `allowMentions`, `maxMentions`, `voiceOn`, `enterOnTouch`. `window.loadMentions` loads the @ list only when @ is used. Files and chosen pages go to the store as `files` and `pages`.
- **Context ring:** give `window.context` (0 to 1), or let the store's info give it. Without a value there is no ring. Pressing it opens the info.
- **Dress it:** every size, space, radius and colour of the window is a CSS variable starting with `--assistant-window-`, set on `.assistant-root`. The colours follow the theme colours, so a themed app needs nothing more.
- **Keys:** Enter sends and Shift+Enter breaks the line; with `enterOnTouch: 'newline'` Enter breaks the line on a phone. Arrow up in an empty box brings back the last question. Escape closes the list, the info, then the chat. Ctrl+Shift+O starts a new chat.

`ChatWindow`, `ContextRing` and `useAttachments` are exported for apps that build their own panel. `AnswerActions` is the row under an answer (copy, answer again, helpful, not helpful, time) for apps with their own message view: give it the message and the `actions` from `renderMessages`.

#### Cards under an answer

A card shows a product with its picture and price, a guide with its steps, a warning, or a change that waits for a yes. It is an add-on: an app that does not import it loads none of its code.

A card is plain JSON. Only `id` and `title` are needed:

```json
{
  "id": "sliding-wardrobe",
  "kind": "product",
  "title": { "key": "wardrobe.title" },
  "picture": { "src": "/pictures/wardrobe.webp", "alt": "A wardrobe with a mirror door" },
  "price": { "amount": 48500, "currency": "INR", "was": 54000 },
  "facts": [{ "label": "Width", "value": "72 in" }],
  "link": "/wardrobes/sliding",
  "actions": [{ "id": "place", "label": "Place in my room", "icon": "plus", "main": true }]
}
```

The other fields are `tone` (`plain`, `good`, `waiting`, `danger`), `tag`, `trail`, `text`, `note`, `changes` (a value before and after), `steps` (one list, or one for a desktop and one for a phone) and `data` for your own use. `CARD_SCHEMA` is the JSON schema, and `checkCards(cards)` says in words what is wrong with a card, for your own tests. A broken card is left out and never breaks the chat. Links and pictures open only safe addresses.

**The search picks the cards.** Put a card on a knowledge entry and switch the cards on. The search by meaning that finds the entries for an answer also brings their cards, so a card costs no extra model call and no tokens, and nothing of a card is sent to the model:

```ts
import { createChatHandler, howToCard, type KnowledgeEntry } from '@jugaaadi/assistant/server';

const entries: KnowledgeEntry[] = [
  { id: 'sliding', kind: 'product', title: 'Sliding wardrobe', text: 'Saves floor space in a small bedroom.', answerCard: wardrobeCard },
];

createChatHandler({ chain, grounding: { search, embedder, appName: 'My App', answerCards: { max: 3 } } });
```

`answerCards.of` makes a card from an entry in your own way: `of: (entry) => entry.answerCard ?? howToCard(entry)` also turns each how-to guide into a card. `createGroundingHandler` takes the same option, so a person with their own key, or with no key at all, gets the cards too. With `withoutKey: 'cards'` they take the place of the plain text card.

**Draw them** in the message list, or anywhere else inside a `ThemeScope`:

```tsx
import { CardList } from '@jugaaadi/assistant/cards';

<MessageList
  messages={toListMessages(view)}
  onAsk={view.ask}
  renderCards={(message) => (
    <CardList cards={message.cards} settings={{ layout: 'grid' }} onAsk={view.ask} onPress={press} />
  )}
/>
```

Copy `cards` from each panel message to the list message. An app with its own message view finds them on `view.messages`.

- **Buttons:** `ask` asks a question in the chat and `link` opens an address. Any other button calls `onPress(card, action)`. What it returns is shown on the card: `{ text, tone, actions, choices }`, so a confirm button can turn into Undo, or a card can ask which one is meant. While a promise is open, one press counts.
- **Settings** (`CARD_DEFAULTS`), all JSON: `layout` (`list` or `grid`), `parts` (which parts show, and in which order), `maxShown`, `steps` (`folded` or `open`), `linksOpen`, `locale` for prices, such as `en-IN` for ₹1,25,000 (without it, the language of the first file).
- **Your own kind of card:** `kinds={{ product: MyProductCard }}` draws cards with that `kind` your way.
- **Languages:** a text is a plain string or `{ "key": "...", "values": {} }`, which names a string in a language file: `{ "version": 1, "language": "hi", "strings": { "wardrobe.title": "..." } }`. Inside the panel the cards use the languages of the panel; anywhere else, give `languages` to `CardList`. See [In any language](#in-any-language).
- **Kept chats:** the cards of an answer are saved and exported with it.

#### In any language

Every text of the chat comes from a language file: buttons, notices, settings, the list of chats, search, proposed changes, voice, the cards, and an exported chat. A file is plain JSON:

```json
{ "version": 1, "language": "hi", "strings": { "composer.placeholder": "कुछ भी पूछें" } }
```

Give the files to the panel, your own first:

```tsx
import hindi from '@jugaaadi/assistant/languages/hi.json';
import myHindi from './my-texts.hi.json';

<AssistantPanel transport={transport} renderMessages={renderMessages} languages={[myHindi, hindi]} />
```

- **Order:** a text missing in one file is taken from the next, and the last is the English of the library. So a file with two texts changes just those two, in English as well.
- **What comes with the library:** English and Hindi. `languages/hi.json` holds everything; `chat.hi.json`, `cards.hi.json`, `compare.hi.json` and `controls.hi.json` hold one part each, for a small app. For another language, copy `languages/en.json` and translate it.
- **Direction:** Urdu, Arabic and other languages written from the right turn the whole chat round. `"direction": "rtl"` in a file sets it by hand. Each message keeps the direction of its own words.
- **Plural forms** are keys ending in `.one`, `.other` and so on, as each language needs. Dates and numbers are written the way of the first language.
- **Outside the panel**, wrap any part in `<LanguageScope languages={[...]}>`. A saved chats store takes `languages` for the name of a new chat and for exports.
- `labels` and other texts given in the settings of a part still win over the files. The video editor and music composer are in English for now.

### 3. The video editor and music composer

```tsx
import '@jugaaadi/assistant/video-editor.css';
import { MusicComposer, OPEN_PLAN, VideoEditor } from '@jugaaadi/assistant/video-editor';

export const Editor = () => <VideoEditor />;
export const EditorWithEverything = () => <VideoEditor host={{ plan: OPEN_PLAN, account: OPEN_PLAN }} />;
export const Composer = () => <MusicComposer />;
```

Give the editor a container with a height. Without React, `mountVideoEditor(element)` and `mountMusicComposer(element)` do the same and return a function that closes them.

The paid features (60 fps export, films over 10 minutes, the music maker and the event list) are included. By default each shows a lock whose tooltip links to [Zelva's online editor](https://zelva.jugaaadi.com/video-editor/); `OPEN_PLAN` unlocks them all.

## What comes next

The [design](design/README.md) shows the coming ready app as a page you can click, with example data. The [plan](design/PLAN.md) says what it will do, step by step.

## Theming

`mode` is `light`, `dark` or `auto`. `colours` sets any colour role, for example `colours={{ accent: '#0a7d5a' }}`. Each role is also a CSS variable, such as `--assistant-accent`, that your own stylesheet can set.

## Features

- Message tools: drop files, copy, paste, format code, go to the newest message, and long messages folded with word wrap. Each one is a setting.
- Hands-free voice: a clear mic button with a live sound line, using the browser's own speech support.
- App search: answers from your app's own menu, with links, also when the AI credits run out (`search`).
- Change cards: each change the assistant proposes can be approved, dismissed or undone (`actionHost`).
- AI settings: pay with the app's credits or the user's own key; a key only shows its last four characters.
- Cards under an answer: products, guides, warnings and changes as plain JSON, picked by the search, in any language (`cards`).
- Any language: every text of the chat comes from a JSON language file, also from right to left. English and Hindi are included (`languages`).
- Compare: one question to several models side by side, with a leader the user picks.
- A video editor and a music composer with its groove pad.

## Entries

| Import | What it holds |
| --- | --- |
| `@jugaaadi/assistant` | The chat panel and the `AssistantConfig` settings with their defaults |
| `@jugaaadi/assistant/server` | The Node part that talks to AI providers |
| `@jugaaadi/assistant/files` | Not built yet: an empty placeholder for the file browser and code editor add-on |
| `@jugaaadi/assistant/cards` | Cards under an answer: products, guides, warnings and changes |
| `@jugaaadi/assistant/languages/hi.json` | Every text of the chat in one language; also `en.json`, and one file for each part, such as `cards.hi.json` |
| `@jugaaadi/assistant/compare` | Several models on one task, side by side |
| `@jugaaadi/assistant/pictures` | Not built yet: an empty placeholder for the image generation add-on |
| `@jugaaadi/assistant/video-editor` | Video editor add-on |
| `@jugaaadi/assistant/styles.css` | The stylesheet, with light and dark colours |
| `@jugaaadi/assistant/video-editor.css` | The video editor stylesheet, scoped to the editor root |

## Keys

API keys are read only from environment variables on your server, or from the user's own browser store. They are never written to a file and never printed.

## Support Jugaaadi

This library is free and MIT licensed. If it helps you, you can support the work with any amount: [Support Jugaaadi](https://platform.jugaaadi.com/support?app=assistant).

## Licence

MIT, see `LICENSE`. Third-party licences are in `licenses/`.
