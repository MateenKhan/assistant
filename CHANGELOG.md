# Changelog

## 0.14.0

Added optional server-side R2 quotas with PostgreSQL reservations, usage alerts and guest retention settings.

Added optional background chat sync with configurable batching, role and content filters, file handling, retries and cancellation.

Use `subscribeChatBatches` to hand new messages to your own offline queue. [See the chat history guide](https://assistant.jugaaadi.com/guides/save-react-chat-history/).

## 0.13.0

- Add opt-in guest identification, conditional credit grants and model pricing in the currency your app selects.
- Search settings by name or description, including common typos. Load the full reference on demand.
- Link directly to Zelva support from GitHub and npm.

## 0.12.2 (2026-12-31)

- Generate a standalone React or Next.js starter with `npx @jugaaadi/assistant init`.
- Translate the optional credit in English and Hindi.

- Add an optional Powered by Jugaaadi Assistant link with panel.branding. Existing chat panels keep it off.
- Add a key-free demo, React and Next.js starters, integration guides and Claude Code setup instructions.

## 0.12.1 (2026-12-31)

- Added a link to Zelva and the origin of the library to the GitHub and npm introductions.
- Added six illustrated chat plans and a Done filter for features already in the library.
- Added the workspace design previews, planned screens and provider playground to the demo site.

## 0.12.0 (2026-12-30)

- Added optional action permissions to the composer. Host applications register the actions that can run automatically, need full access or must always be confirmed.
- Each chat starts in Ask for approval. Approve for me, Full access and Custom apply to new messages only. A retry or restored conversation cannot reuse an earlier approval.

## 0.11.1 (2026-12-30)

- Added numbered troubleshooting steps to all 15 provider settings. The steps open automatically when model lookup, key testing or saving fails.
- Added guidance for blocked browser requests, model permissions, account limits and timeouts, including Z.ai and Groq examples.

## 0.11.0 (2026-12-30)

- Added configurable local commands, typo correction and protected values. Hosts can retrieve multilingual actions and validate model proposals against the selected item.
- Added feedback on action cards, optional feedback callbacks and an opt-in AI retry for downvotes. Votes and earlier turns stay in the chat.
- Added provider routing, encrypted device settings, model discovery, connection checks, editable key exports and benchmarks for accuracy and project cost.
- Moved model selection into the composer toolbar and account and usage details into settings.

## 0.10.0 (2026-12-28)

- Added removable composer selections with per-item actions and approval checks for changed targets.
- Added provider logos, model selection, account avatars, inline usage and reported reset times. Private provider quota details are opt-in on shared servers.
- Added optional icons for example prompts.

## 0.9.0 (2026-12-28)

- Added an optional chat resize handle with configurable limits, remembered width, keyboard controls and double-click reset. Chat and video editor panes use the same drag logic.
- Includes the 0.8.1 host ID fix. Aligned the exported library version with the package version.

## 0.8.1 (2026-12-27)

- Fixed ChatGPT sign-in for local apps. OpenAI requires a UUID host ID to start with `urn:uuid:`. Existing installations keep the same identifier and accounts.

## 0.8.0 (2026-12-27)

### ChatGPT plan sign-in for local apps

- Added the opt-in Node entry `@jugaaadi/assistant/chatgpt-plan` for eligible local apps. It opens OpenAI's sign-in flow through the host browser and lists models for the chosen account.
- The local chat handler uses the existing grounding, streamed answers, cards and action proposals. Requests stay on the selected plan and never fall back to a paid API key.
- Added account switching, token renewal, sign-out and a pause when the account reaches a plan usage limit. [Connection guide](docs/chatgpt-plan.md).

## 0.7.0 (2026-12-27)

### Pictures and videos in the chat

- A picture or a video opens over the whole screen with one press, before and after it is sent, with the next one and the one before. Escape, and Back on a phone, close it and leave the chat open. `MediaViewer` is exported.
- A video plays in the chat with the normal controls of the browser. `messageMedia(message.files)` gives a message of the list its pictures and videos.
- `allowVideos` lets people add videos that only show: such a video stays on the person's device, no model is asked to read it, and the question box says so. Up to 100 MB, or `maxVideoBytes`. Off by default. Video types named in `acceptedKinds` still go to a model that reads them.
- New icons: `play` and `forward`.

### Cards made by the AI

- `makeCards` on `createChatHandler` and `createOwnKeyTransport` lets the AI make cards for an answer: facts, steps, options or a warning, with questions to ask next. It is off by default and needs no extra call. The price, the picture and the address of a card come only from your own pages, never from the AI.

### Fixed

- With your own server, a picture sent without words now reaches the AI.
- On a phone, the small picture in the question box is larger, so that a tap on it does not hit its remove button.

## 0.6.0 (2026-12-26)

### Files with the person's own key

- A question asked with the person's own key now takes its pictures and PDF files along. Until now they were shown in the chat but never reached the model.
- Videos too: Gemini models read them. Put the video types in `acceptedKinds`, and set `maxVideoBytes` for a limit of their own.
- Files that are together larger than 14 MB go to the file store of Google first, with the person's own key, and only once for the same file.
- A follow-up question can be about the photo sent before: the files of the last question that had some are sent again. `earlierFiles` changes how many.
- A question with a file and no words is sent.

### Models by what they read

- A table says which model reads pictures, PDF files and videos; `modelReads` corrects it. When the usual model cannot read a file, a model of another saved key that can is asked.
- With `chooseInChat: true` in the AI settings the model stands beside the question box. Only models that read the attached files are offered, a line names the key to add when none can, and a key button shows until a key is saved. Off by default.
- New model lists for own keys. `gpt-5`, `gpt-5-mini`, `claude-sonnet-4-5`, `deepseek-chat` and `deepseek-reasoner` are replaced by newer models, also where a person had saved one of them.

### Changes proposed with the person's own key

- `createOwnKeyTransport` takes `actions`, so the AI can propose changes without your server. The model is told in the next question what it proposed.
- `system` can be a function, read again for every question, so that it can describe the present state of your app.
- A note of the AI with nothing in it no longer draws an empty list of changes.

### Changed

- React 19 is supported beside React 18.
- The page search of an own-key question gets the words only, no longer the files.
- New icon: `video`. `Picker` takes `typing: false`, which keeps the keyboard of a phone closed.
- `sections` in the AI settings chooses the parts the person sees, for example only the keys.
- Escape in an open list closes the list, no longer the whole chat.
- A file can be dropped anywhere on the chat window: also on the question box and on a new, empty chat.
- In a low and narrow window the first line of an empty chat can be reached by scrolling.

## 0.5.0 (2026-12-26)

### Cards under an answer

- A new entry, `@jugaaadi/assistant/cards`, draws cards under an answer: a product with picture and price, a guide with steps for the device in use, a warning, or a change that waits for a yes and can be undone. An app that does not import it loads none of its code.
- A card is plain JSON. `CARD_SCHEMA` is its schema, `checkCards` says what is wrong with a card, and a broken card is left out. Links and pictures open only safe addresses.
- The search picks the cards: a `KnowledgeEntry` can carry an `answerCard`, and `answerCards` on the grounding sends the cards of the entries it found in a new `cards` event. No extra model call, and nothing of a card goes to the model. `howToCard` makes a card from a how-to guide. Off by default.
- The own-key route brings the cards too. With `withoutKey: 'cards'` they take the place of the plain text card.
- `MessageList` takes `renderCards`; panel messages and list messages carry `cards`. An answer that failed before its first word stays in the chat when it has cards.
- Every text of a card can come from a language file.
- Cards are saved and exported with a chat. The saved format is now version 2; files of version 1 are still read.
- Three new icons: `warning`, `target` and `cart`.

### Every text from a language file

- `AssistantPanel` takes `languages`, a list of plain JSON files. Every text of the chat comes from them: buttons, notices, AI settings, the window and its list, messages, search, proposed changes, voice, compare and exported chats. A text missing in one file is taken from the next, and at last from the English of the library.
- English and Hindi come with the library: `languages/hi.json` holds everything, and `chat`, `cards`, `compare` and `controls` have a file each.
- Languages written from the right turn the whole chat round, and each message keeps the direction of its own words.
- `LanguageScope` gives the languages to parts used outside the panel; `CompareView` and `CardList` also take `languages`, and so does the saved chats store.
- The English texts are the same as before, and `labels` given by the app still win.
- New texts that had no setting until now: the notices, the AI settings, voice problems, refused files and the empty list of a picker.
- Voice typing has its texts in the language files too, and the list of spoken languages is named in the language of the chat. `ai.spoken.<code>` in a file names a language that is not in the list.
- A key that cannot be saved throws a `KeyProblemError` with a `problem` code, so an app can word it.

### An empty chat greets the person

- A new chat in the chat window shows a greeting for the time of day, in the language of the chat, above its line; the line is now smaller and quiet. `greeting: false` brings back the line alone.
- On a wide window the question box stands in the middle until the first question, then goes to the foot. `emptyChatInMiddle: false` keeps it at the foot.
- `assistantName` and `personName` add the two names; both start empty. Example questions still show only when the app gives them.

### Fixed

- "1 seconds" in the AI settings reads "1 second".
- The row of buttons under the last answer was cut off at the end of the list on a desktop.

## 0.4.2 (2026-12-26)

### Voice typing

- New voice setting `dictationOnly`, off by default. The mic then only adds the spoken words to the end of the message being written: typed text, files and chosen pages stay, nothing is sent until the person sends it, and hands free and reading aloud do not run. Changing chats while the mic is on stops it.
- With `dictationOnly` the mic stops after `dictationMaxMs`, 120000 ms (2 minutes) by default, and keeps the words.
- With `dictationOnly` the question box is one row with the mic directly before Send, in the panel and in the chat window. A window under 22rem wide that shows both the attach and the @ button puts the buttons on their own row.
- AI settings show only the language and the privacy note for voice when `dictationOnly` is on. The language list has names instead of codes and more languages, among them Bengali, Gujarati, Kannada, Malayalam, Marathi, Tamil, Telugu and Urdu (`VOICE_LANGUAGES`).
- `useKeptAiSettings(base, storageName)` keeps the person's choices from AI settings in the browser. It never keeps a key.

### Changed

- `AssistantPanel` now uses `aiSettings.settings.voice` for its question box, so the voice choices in AI settings take effect. A value in the `settings` prop still goes first.
- `aiSettings.settings.voice` may hold only some of the voice settings; the defaults fill in the rest.
- A list in AI settings can be scrolled by touch without choosing the row under the finger, and opens again when its field is pressed a second time.
- AI settings no longer show an empty box at the end when there is no note to show.

## 0.4.1 (2026-12-23)

- The readme shows where the assistant is used, with a link to try it, and how to support the work. No code change.

## 0.4.0 (2026-12-22)

Three parts. Each is off until you switch it on, so an app that changes nothing keeps the chat it has.

### Many chats, kept on the person's device

- `createChatsStore(transport, options)` holds many chats instead of one: new, open, rename, pin, delete and clear with Undo, search, drafts. The list loads without messages, and an answer goes on while the person opens another chat.
- A chat gets its name (one to three words) and its title from the server's `turn` event; without that event, from the first meaningful words of the first question, in any script. A name the person typed is never changed.
- Chats are kept in their own IndexedDB database behind a backend you can replace; `backend: 'memory'` keeps nothing after a reload. `maxChats` and `maxBytes` limit it. When the device is full or does not allow saving, chatting goes on and the state says which chats are not saved; nothing is deleted to make room.
- `info(id)` gives name, title, summary, topics, times, questions, models, tokens in, from cache, to cache and out, the cost when you give `prices`, and how full the context is. The summary is renewed by one model call only when the info is asked for and an answer is newer than it.
- `exportChat` and `exportAll` write `.md` or `.json` with safe file names; `importChats` reads the `.json` back and lifts older versions. The saved format has a version and a JSON schema (`CHAT_FORMAT_VERSION`, `CHAT_FILE_SCHEMA`) and keeps, per answer, provider, model, settings, tokens, seconds, the sources shown with their score, topic and note.
- With `keepPreviews: true` each attached picture is kept as a small redrawn copy, so a reloaded chat still shows it. The full picture and the content of any other file are never kept.
- The conversation store takes first messages, reports each step, edits a question, answers again, rates an answer, and carries files and chosen pages to the transport.

### The chat window

- `AssistantPanel` takes `window` and then draws a full chat window: a header, tabs, a list of chats, a quiet question box, plain answers and a composer in one row. Every part is a setting in `window.settings`, and every text is in `labels`.
- On a wide window the open chats are tabs that shrink and then scroll; the list of chats stands beside the chat from `listBesideFromPx` and covers it below that and on a phone. Closing a tab does not delete the chat.
- With the chats store as `window.chats` the window draws the list (search, pinned, today, yesterday, earlier), rename, pin, delete and clear with Undo, info and export, and a line when the device is full.
- `MessageList` with `look: 'window'` draws the question in a soft box and the answer as plain text, with copy, answer again, helpful and not helpful, and edit under a question. A long question shows its first lines and opens by one press. `answerAllows` says what an answer may hold (lists, tables, code, images, links); a part that is off is never drawn.
- The question box can attach files (`allowFiles`, `maxFiles`, `acceptedKinds`, `shrinkPicturesToPx`), choose pages with @ (`allowMentions`, `window.loadMentions`), take voice, and send `files` and `pages` to the store.
- A context ring shows how full the context is. Sizes, spaces and colours are CSS variables starting with `--assistant-window-`. Keys: Enter sends, Shift+Enter breaks the line, arrow up brings back the last question, Escape closes the list, the info, then the chat. On a phone the window can fill the screen and the back gesture closes it.

### Chat memory, staying on the subject, asking back, files and chosen pages

- Chat memory, off unless you pass `memory` to `createChatHandler`. The server keeps no conversation: after each answer it sends a `turn` event with a short note (topic, the question in English, what was answered in two lines, the pages shown with a one-line summary), and the browser sends its notes back with the next question as `notes`. The model then gets the notes that fit the new question instead of the whole transcript.
- The prompt has a fixed order: the rules first and always the same, then earlier turns or notes, then the entries for this question beside the question. Providers with a row in `CACHE_ROWS` get cache marks on the fixed part and on unchanged turns. The row knows, per model, the least prompt length that can be cached and the price of a cache read; a model it does not know gets the most careful values. A pure `decide` function picks whole turns or notes: `historyRule: 'cheapest'` by price, `historyRule: 'hot-turns'` whole turns while the last answer is younger than the cache lifetime and notes after a longer gap or a change of topic.
- Only the best entries go whole, cut to the parts that fit the question (`cardsWhole`, `cardChars`); the next ones go as address, title and summary (`cardsAsSummary`).
- The same first question again gets the saved answer with no model call (`repeatAnswers`), as long as the entries and the rules are unchanged. It still passes the gate, and `afterCall` gets `cached: true`.
- A `scope` on the grounding makes the reading step also say whether the question is about your subject (`ABOUT: yes, no or unsure`). A plain no gets the off-topic note with no search result and no answer call. This happens before any search, also on the own-key route, and the note comes in the person's language from the reading step itself, with no second call. Unsure is searched and answered only when an entry covers it; otherwise the chat says it found nothing and shows no closest page. With a scope the answer rules also forbid program code, poems, homework, news and translations of other texts, also when wrapped in the subject. Pictures from the entries stay welcome. New settings `strongMatch`, `unsureFloor` and `closestFloor`.
- With memory the reading step also returns a topic, the notes it needs and, on a first question or a new topic, a name and a title for the chat.
- The `usage` event and `CallUsage` carry cache read and cache write tokens; the event also carries provider, model, time to the first word, total time and how the history was sent. Sources carry their score.
- A request with `summary: true` and `notes` returns one `summary` event of at most 50 words. It passes the gate like any call.
- With `askBack` on the grounding the chat asks back instead of guessing: when the reading step finds two meanings, a missing piece or a contradiction, the person gets one short question with two or three full questions to tap. Each offered question is checked against the search, so none is invented, and the chat never asks back twice in a row. A question that no entry covers gets the nearest pages as questions. No additional model call.
- With `files` on the handler a question can carry up to 4 pictures (JPG, PNG, WebP) or PDF files. The server checks count, size and the real content. The reading step sees them too, judges question and picture together and writes one line of what it shows; that line stays in the note, and the picture is never stored or logged.
- `pinned` in the request names pages the person chose: the app resolves them with `grounding.pinned`, their entries come first, and the search is skipped when they cover the question.
- When the search by meaning does not answer, the question goes by words, `wordFloor` can ask for a stricter word score, and one log line without the question says so.
- Every part can be replaced: `topicOf`, `summaryOf`, `noteOf`, `decide`, `answerStore`, `cacheRows`. Every number is in `MEMORY_DEFAULTS`.

## 0.3.0 (2026-12-19)

- A question the help does not cover can now get "Did you mean" buttons: a new `suggest` option on the grounding is given the question and the closest entries and returns up to three questions to offer. The not-found note then says "Did you mean one of these?" and shows them as questions the person can send with one tap. With no `suggest`, or when it returns nothing or fails, the note is unchanged.
- The chat can read the question first: a new `readQuestion` option on the grounding (`about`, `featureNames`, `earlierTurns`, `timeoutMs`). The model turns the question, in any language, with typos or as a follow-up, into a short plain English search query. The embedding, the search and the off-topic check use the query, and the answer is still written for the question itself, in its own language. If the step fails or takes over 5 seconds, the question itself is searched.
- A note for an off-topic or unknown question that follows a read question is shown in the person's language, with its suggestions. Page titles and links stay as they are. An English question makes no extra call.
- With `readQuestion`, the gate is asked once before the first model call and `afterCall` runs once with the tokens of every step, also for a note or a failed answer. Without it, the order and the counting are unchanged.
- A reading or a translation the model stopped for length is never used: the question itself is searched, or the note stays in English. The translation has its own larger output limit. A step that timed out counts an estimate of its input tokens. After a failover, the reading tokens are counted under the model that answered.
- `createOwnKeyTransport` takes the same `readQuestion` and runs the step in the browser with the person's own key. The grounding request can carry a `query` of at most 300 characters; `createGroundingHandler` searches with it and still calls no model. A `Ground` function now gets the query as an optional third argument.
- `onMiss` now also carries the `query` that was searched when it differs from the question. `ReadQuestionOptions` is exported from the main and the server entry.

## 0.2.0 (2026-12-18)

- Search by meaning now also runs the keyword search over every entry and merges the two rankings (reciprocal rank fusion), so a question with the right words is found even when its meaning score is low, and a question in another language is found by meaning. Each match carries `meaningScore` and `keywordScore`, and `score` is now the merged score. The result carries `bestMeaning`, the closest entry's meaning score before any floor. New settings: `fusionK`, `fusionDepth`, `keywordWeight`.
- The off-topic check uses `bestMeaning`, and a new `offTopicFloor` (off by default) calls a question off-topic when even the closest entry is that far from it. `offTopicExamplesAs: 'query'` embeds the off-topic examples as questions. A search can set `onTopic` on its result to skip the check.
- The model is told to reply in the same language and script as the question.
- A grounded answer now carries `cards`: each entry's title, text and, for a how-to, its desktop and phone steps. With `withoutKey: 'cards'`, `createOwnKeyTransport` shows the best card to a person with no key saved, with no model call, then a `cards_only` note that offers the AI settings.

## 0.1.3 (2026-12-18)

- With your own key and none saved yet, the chat now says "Add your own AI key" with a button that opens the AI settings, instead of telling the person to contact the site owner.
- When the provider refuses a person's own key, the own-key transport sends `key_refused` (was `auth`), and the chat says the key was refused with the same settings button, instead of asking them to sign in.

## 0.1.2 (2026-12-17)

- The chat can answer only from your own entries: how-tos, guide sections and FAQ answers (`grounding` on `createChatHandler`). The entries it used come first as sources, and the model is told never to state a price.
- Junk is refused before any cost: an empty question, one with no letters or digits, one over 2,000 characters, or the same question again within a minute gets a short note. More than 5 questions a minute from one person gets a `burst` refusal.
- Off-topic and unknown questions get a note with example questions or the closest pages, with no model call. They do not use up a daily question.
- `createHttpEmbedder` calls any OpenAI-compatible `/v1/embeddings` service: a 3 second limit for questions, clear error codes, and keys only from `EMBEDDINGS_API_KEY` and `EMBEDDINGS_REBUILD_API_KEY`.
- Vectors are kept in PostgreSQL with pgvector (`createPgVectorStore`, with your own query function, so the library adds no database package). `startKnowledgeSync` embeds only new or changed entries in the background, saves after every batch and retries after a failure.
- The chat panel shows sources under an answer, and each suggestion as a row with its own ask button. Notes and the question they answered are never sent back to the model.
- Bring your own key, answered from your entries: `createGroundingHandler` on the server only checks and matches the question, `createServerGrounding` passes the result to `createOwnKeyTransport`, and the person's key pays for the answer. If grounding fails the chat shows `grounding_unavailable` and never answers without your entries; with Claude Haiku 5.5, the default for a Claude key, thinking is off so the answer fits the cap; other Claude models keep their own thinking.

## 0.1.1 (2026-12-17)

- Use-your-own-key chat now works from the package: `createBrowserModels` is exported, so an app can build `createOwnKeyTransport` from it. The readme shows the setup.
- A person's own Claude key uses Claude Haiku 5.5 by default, the current and cheapest Claude model (was Haiku 4.5).
- The video editor frees the media it loaded when the last editor or composer on the page closes. Opening it again reopens the saved film with fresh media, including a clip added just before it closed.

## 0.1.0 (2026-12-16)

- Chat panel for React 18 apps: message tools (drop files, copy, paste, format, go to newest, long messages folded), every one a setting.
- Hands-free voice: a clear mic button with a live sound line, using the browser’s own speech support.
- App search: answers from the app’s own menu with links, also when the AI credits run out.
- Change cards: each change the assistant proposes can be approved, dismissed or undone.
- AI settings: pay with the app’s credits or your own key; a key only shows its last four characters.
- `@jugaaadi/assistant/server`: talks to AI providers; keys come only from environment variables.
- `@jugaaadi/assistant/compare`: one question to several models side by side, with a leader you pick.
- `@jugaaadi/assistant/video-editor`: a video editor and music composer with its groove pad. Paid features show a lock with a link to Zelva’s online editor; the open plan unlocks them.
- `files` and `pictures` are empty placeholders, not built yet.

## Earlier

- Skeleton: six entries (main, server, files, compare, pictures, video-editor) and a stylesheet, `AssistantConfig` with defaults, a demo app with a browser smoke test on desktop and phone, and repo checks.
