# All options

Every setting, its default and what it does. Leave a key out to get its default. The code that passes these settings to the library is in [connect.md](connect.md).

The key `dictationOnly`, the key `dictationMaxMs` and the function `useKeptAiSettings` need the release after 0.4.1. In 0.4.1, `aiSettings.settings.voice` also has no effect on the question box.

The [cards](cards.md), the [languages](languages.md) and the greeting of an empty chat need version 0.5.0 or later. The large view of pictures and videos, `allowVideos` and [cards made by the AI](cards.md#cards-the-ai-makes) need version 0.7.0 or later.

| Browser | Server | Other |
| --- | --- | --- |
| [Panel](#panel) | [Server](#server) | [Compare](#compare) |
| [Colours](#colours) | [Limits and credits](#limits-and-credits) | [Video editor](#video-editor) |
| [Question box](#question-box) | [Your own pages](#your-own-pages) | [Feature flags](#feature-flags) |
| [Voice](#voice) | [Page search](#page-search) | [Code only](#code-only) |
| [Chat window](#chat-window) | [Chat memory](#chat-memory) | |
| [AI settings](#ai-settings) | [Proposed changes](#proposed-changes) | |
| [Own keys](#own-keys) | | |
| [Messages](#messages) | | |
| [Chats store](#chats-store) | | |
| [Texts](#texts) | | |

## Panel

Props of `<AssistantPanel>`.

| Key | Default | What happens |
| --- | --- | --- |
| `mode` | `"auto"` | Use `"light"`, `"dark"`, or `"auto"` to follow the device |
| `colours` | `{}` | Changes any [colour](#colours). The others keep their default |
| `settings` | `{}` | Holds the [question box](#question-box) and [voice](#voice) keys |
| `window` | none | Turns the plain panel into the [chat window](#chat-window). An empty `{}` is enough |
| `window.context` | from `window.chats` | A number from 0 to 1 that says how full the context ring is |
| `languages` | `[]` | [Language files](languages.md) for every text, yours first. A missing text comes from the next file, and at last from the English of the library |
| `mentions` | `[]` | Pages the person can choose with @, such as `[{ "id": "returns", "name": "Returns" }]` |
| `model` | none | A line under the question box, such as `{ "name": "Fast", "credits": 1 }`. Plain panel only |
| `panel.showSettings` | `true` | Shows the AI settings button when you pass `aiSettings` |
| `search.entries` | none | Your menu and pages. Adds a search without AI |
| `search.settings.maxResults` | `8` | Most results shown |
| `search.settings.searchWhen` | `["daily_limit", "no_credits", "monthly_cap", "not_configured", "offline", "provider_down"]` | Problems after which the question is searched in your entries |
| `search.settings.kinds` | `tool`, `setting`, `steps`, `word`, `page` | Name and icon of each kind, such as `{ "page": { "label": "Page", "icon": "file" } }`. Your value replaces the whole list |
| `changeCards.previewOnPhone` | `true` | On a narrow panel, each change is previewed before it is kept |
| `changeCards.layout` | `"auto"` | Use `"phone"` or `"desktop"` to fix the layout |
| `changeCards.phoneMaxWidthPx` | `480` | Up to this width, `"auto"` uses the phone layout |
| `className` | none | Your CSS class on the panel |
| `data-testid` | `"assistant-panel"` | Start of every test id |

A search entry looks like this. Only `id`, `title`, `kind` and `href` are required.

```json
{
  "id": "returns",
  "title": "Returns",
  "kind": "page",
  "href": "/help/returns",
  "path": ["Help"],
  "keywords": ["refund"],
  "synonyms": ["send back"],
  "detail": "How to return an order"
}
```

## Colours

Keys of `colours`. A value you give is used in both light and dark mode.

| Key | Light | Dark | Used for |
| --- | --- | --- | --- |
| `page` | `#ffffff` | `#0f1115` | Page background |
| `panel` | `#f6f7f9` | `#171a21` | Panel background |
| `line` | `#d9dde3` | `#2a2f3a` | Borders |
| `text` | `#1b1f24` | `#e6e8ec` | Text |
| `quietText` | `#5b6470` | `#9aa3af` | Notes and hints |
| `accent` | `#2563eb` | `#60a5fa` | Buttons, links and focus |
| `waiting` | `#b7791f` | `#f6c35b` | Waiting |
| `danger` | `#c53030` | `#f87171` | Errors, stop and delete |
| `assistant` | `#6d28d9` | `#a78bfa` | The leading model in Compare |
| `addedLine` | `#e6f6ea` | `#12301d` | Added lines. The chat does not use it yet |
| `removedLine` | `#fbe9e9` | `#3a1616` | Removed lines. The chat does not use it yet |
| `codeText` | `#1b1f24` | `#e6e8ec` | Code |
| `codeKeyword` | `#7c3aed` | `#c4b5fd` | Code keywords |
| `codeString` | `#047857` | `#6ee7b7` | Code strings |
| `codeComment` | `#6b7280` | `#9ca3af` | Code comments |

Each colour is also a CSS variable, such as `--assistant-quiet-text`. Corners are `--assistant-radius` with the default `0.5rem`, and the font is `--assistant-font`. The [sizes and spaces of the window](../packages/assistant/src/chat/window/window-tokens.css) are variables that start with `--assistant-window-`.

## Question box

Keys of `settings`. Four defaults change when you pass `window`.

| Key | Plain panel | With `window` | What happens |
| --- | --- | --- | --- |
| `look` | `"classic"` | `"window"` | Style of the box |
| `showAttach` | `false` | `true` | Shows the attach button |
| `showMention` | `false` | `true` | Shows the @ button when there are `mentions` or `loadMentions` |
| `enterOnTouch` | `"send"` | `"newline"` | What Enter does on a touch screen |

The other defaults are the same in both.

| Key | Default | What happens |
| --- | --- | --- |
| `enterSends` | `true` | Enter sends and Shift+Enter breaks the line. With `false`, Ctrl+Enter or Cmd+Enter sends |
| `maxRows` | `8` | The box grows to this many lines, then scrolls |
| `allowFiles` | `true` | Files can be dropped, pasted or attached. The server must allow [`files`](#server) too |
| `acceptedKinds` | `["image/*"]` | File types taken, such as `"application/pdf"` or `"video/mp4"`. Videos need a person's own key, see [which model reads what](#which-model-reads-what) |
| `acceptedLabel` | `"pictures"` | Names those types when a file is refused |
| `maxFileBytes` | `10485760` | Larger files are refused. The default is 10 MB |
| `allowVideos` | `false` | With `true`, people can also add videos that only show. Such a video plays in the chat and stays on the person's device. Video types named in `acceptedKinds` still go to the AI |
| `maxVideoBytes` | `0` | Larger videos are refused. `0` means the limit of `maxFileBytes`, and 100 MB for videos that only show |
| `maxFiles` | `0` | Files in one question. `0` means no limit |
| `shrinkPicturesToPx` | `0` | Longest side of a picture before it is sent. `0` keeps the size |
| `shrinkQuality` | `0.85` | JPEG quality of a smaller picture, from 0 to 1 |
| `allowMentions` | `true` | Typing @ opens the list of pages |
| `maxMentions` | `0` | Pages in one question. `0` means no limit |
| `mentionLimit` | `8` | Rows in the @ list |
| `placeholder` | `"Ask anything"` | Text in the empty box |
| `creditWord` | `"credits"` | Word after the credits of `model` |
| `messageLabel` | `"Message"` | Name of the box for screen readers |
| `sendLabel` | `"Send"` | Name and tooltip of the send button |
| `stopLabel` | `"Stop the answer"` | Name and tooltip of the stop button |
| `micLabel` | `"Speak your message"` | Name and tooltip of the mic |
| `stopReadingLabel` | `"Stop reading aloud"` | Name and tooltip of the button while an answer is read |
| `attachLabel` | `"Attach a file"` | Name and tooltip of the attach button |
| `mentionLabel` | `"Mention something"` | Name and tooltip of the @ button |

## Voice

**The mic is on by default and sends by itself.** `voiceOn` starts as `true` and `dictationOnly` starts as `false`. The person speaks, is quiet for 1.5 seconds, and the message goes out. Set `dictationOnly` to `true` to have the person check and send it, or `voiceOn` to `false` for no mic.

Version 0.4.1 does not know `dictationOnly` or `dictationMaxMs`. It ignores them, so its mic still sends by itself.

Put these keys in one of two places.

| Place | Who decides |
| --- | --- |
| `settings` | You. The person cannot change these values, even if AI settings show them |
| `aiSettings.settings.voice` | You set the start value and the person can change it in AI settings. Needs the release after 0.4.1 |

A key in `settings` wins over the same key in `aiSettings.settings.voice`.

| Key | Default | What happens |
| --- | --- | --- |
| `voiceOn` | `true` | Shows the mic. `false` turns all voice off |
| `dictationOnly` | `false` | With `true`, the mic only types into the message. Nothing is sent, hands free is off and answers are not read aloud |
| `dictationMaxMs` | `120000` | Voice typing stops after this time and keeps the words. Zero or less gives the default |
| `voiceLanguage` | `""` | Language spoken, such as `"en-IN"` or `"hi-IN"`. Empty uses the browser language |
| `sendAfterQuietMs` | `1500` | Sends after this much silence. Voice typing does not use it |
| `handsFree` | `false` | Reads each answer aloud, then listens again |
| `readAloud` | `"hands-free"` | Reads answers only when hands free is on. Use `"always"` or `"never"` to change that |
| `voiceName` | `""` | Reading voice. Empty lets the browser choose |
| `codeNote` | `"Code skipped."` | Said in place of a code block |
| `hideMicWhenUnsupported` | `false` | With `false`, the mic stays and explains the problem when pressed |
| `barEveryMs` | `50` | Time between two bars of the sound line |

While voice typing, the tick keeps the words. The cross and Escape drop them. Changing chats also drops them.

The browser's own speech service turns speech into text. It may send the voice to its maker, it needs https, and it decides which languages work.

## Chat window

Keys of `window.settings`. Tabs, the list and new chats need a [chats store](#chats-store) in `window.chats`.

| Key | Default | What happens |
| --- | --- | --- |
| `header` | `true` | Shows the top bar |
| `tabs` | `true` | Shows open chats as tabs when the window is wide |
| `tabsAtStart` | `4` | Tabs open at the start |
| `tabsFromPx` | `640` | Least window width for tabs |
| `list` | `true` | Shows the button for the list of chats |
| `listStartsOpen` | `false` | Opens the window with the list showing |
| `listBesideFromPx` | `960` | From this width the list stands beside the chat. Below it, the list covers the chat |
| `newChat` | `true` | Shows the new chat button |
| `menu` | `["rename", "info", "export", "clear", "delete", "settings"]` | Rows of the menu, in this order. A row shows only when it can work |
| `exportFormats` | `[{ "id": "md", "label": "Markdown" }, { "id": "json", "label": "JSON" }]` | Export rows of the menu |
| `close` | `true` | Shows the close button when you pass `onClose` |
| `wider` | `true` | Shows the wider button. With resizing enabled it toggles the expanded and remembered widths. Otherwise set the width through `onSize`. |
| `taller` | `true` | Shows the taller button. It only calls `onSize`, and your app changes the size |
| `emptyChat` | `true` | An empty chat shows a greeting, one quiet line and the examples |
| `greeting` | `true` | Greets by the time of day. `false` leaves the line alone |
| `emptyChatInMiddle` | `true` | On a wide window the question box stands in the middle until the first question. `false` keeps it at the foot |
| `assistantName` | `""` | A name above the greeting |
| `personName` | `""` | Greets the person by this name |
| `examples` | `[]` | Questions to tap in an empty chat |
| `maxExamples` | `4` | Most examples shown |
| `contextRing` | `"filling"` | Shows the ring from `contextRingFrom`. Use `"always"` or `"never"` to change that |
| `contextRingFrom` | `0.6` | Share at which the ring appears |
| `phoneBelowPx` | `480` | A narrower screen counts as a phone |
| `fullScreenOnPhone` | `true` | Fills the screen on a phone |
| `backClosesOnPhone` | `true` | Back closes the full-screen chat when you pass `onClose` |
| `undoMs` | `7000` | How long Undo shows after delete or clear |
| `shortcuts` | `true` | Escape closes. Ctrl+Shift+O or Cmd+Shift+O starts a chat |
| `locale` | language of the chat | Language of dates in the info. Without `languages`, the browser language |
| `labels` | see [Texts](#texts) | Every text of the window |

## AI settings

Keys of `aiSettings.settings`. AI settings open from the settings button and show only when you pass `aiSettings`. That prop also needs `vault`, `keyCheck` and `onChange` from code, as shown in [connect.md](connect.md#the-browser).

| Key | Default | What happens |
| --- | --- | --- |
| `allowCredits` | `true` | Shows the credits of your app |
| `allowOwnKey` | `true` | Shows fields for the person's own keys |
| `payWith` | `"credits"` | Or `"own-key"`. Only stored. Your app reads it and picks the transport |
| `creditModel` | `null` | Chosen credit model. Only stored. Your app reads it |
| `providers` | `["google", "anthropic", "openai", "deepseek"]` | Providers a key can be added for |
| `providerNames` | `{ "google": "Gemini", "anthropic": "Claude", "openai": "OpenAI", "deepseek": "DeepSeek" }` | Name of each provider. Your value replaces the whole list |
| `keyModels` | see below | Models offered for a saved key. The first of a provider is used until the person picks one. Your value replaces the whole list |
| `sections` | `['pay', 'keys', 'voice', 'search']` | The parts of the AI settings the person sees, for example `['keys']` in an app that only has own keys |
| `chooseInChat` | `false` | Shows the model beside the question box, and a key button until a key is saved. Only models that read the attached files are offered. Needs `payWith: "own-key"` |
| `modelReads` | `{}` | Corrects [what a model reads](#which-model-reads-what), such as `{ "claude-next": ["picture", "pdf", "video"] }` |
| `voice` | see [Voice](#voice) | Start values the person can change. With `dictationOnly`, only the language is shown |
| `languages` | see below | Languages the person can speak. `""` is the browser language. `ai.spoken.pa-IN` in a [language file](languages.md) names one that is not in the list |
| `quietChoicesMs` | `[1000, 1500, 2000, 3000]` | Choices for `sendAfterQuietMs` |
| `searchWhenAiCannot` | `true` | A switch that is only stored. Your app reads it. The panel follows `search.settings.searchWhen` |
| `storageNote` | `"Your keys are stored encrypted in this browser and go only to their provider."` | Note about keys |
| `keptForNote` | `""` | Your note on how long questions are kept |
| `verdictWords` | see below | Text for each result of a key check. Your value replaces the whole list |

The defaults that are too long for the table are these.

```json
{
  "keyModels": {
    "google": ["gemini-3.5-flash-lite", "gemini-3.8-flash"],
    "anthropic": ["claude-haiku-5-5", "claude-sonnet-5-6", "claude-opus-5-6"],
    "openai": ["gpt-6-luna", "gpt-6.3-astra"],
    "deepseek": ["deepseek-flash", "deepseek-v4-pro"]
  },
  "languages": [
    "", "en-IN", "en-GB", "en-US", "en-AU", "hi-IN", "bn-IN", "gu-IN", "kn-IN", "ml-IN",
    "mr-IN", "ta-IN", "te-IN", "ur-IN", "ar-SA", "de-DE", "es-ES", "es-MX", "fr-FR", "id-ID",
    "it-IT", "ja-JP", "ko-KR", "pt-BR", "ru-RU", "tr-TR", "vi-VN", "zh-CN"
  ],
  "verdictWords": {
    "works": "Works",
    "quota": "Quota used up",
    "auth": "Wrong key",
    "blocked": "Blocked by the provider for browsers",
    "failed": "Check failed, try again"
  }
}
```

`useKeptAiSettings(base, storageName)` keeps the person's choices in the browser. The default `storageName` is `"assistant-ai-settings"`. It keeps `payWith`, `creditModel`, `searchWhenAiCannot`, `voiceLanguage`, `handsFree`, `sendAfterQuietMs`, `readAloud` and `voiceName`. It never keeps a key or `dictationOnly`.

## Own keys

A person can pay with their own provider key. The key is encrypted in the browser and goes only to its provider. The [own key guide](https://github.com/MateenKhan/assistant/blob/f757c1fc63dca1eee1bc001a987de0d9c4c4c96d/README.md#let-people-use-their-own-key) shows the code.

| Function | Key | Default | What happens |
| --- | --- | --- | --- |
| `createKeyVault` | `databaseName` | `"airtajal-assistant-keys"` | Name of the browser database for keys |
| | `minimumKeyLength` | `8` | Shorter keys are refused |
| `createBrowserModels` | `defaultModels` | first model of each provider in `keyModels` above | Model used until the person picks one, such as `{ "openai": "gpt-6.3-astra" }` |
| | `keyModels`, `modelReads` | as in AI settings | Pass the same values here when you change them there |
| `createOwnKeyTransport` | `system` | none | Your instructions to the model, or a function that returns them, read again for every question |
| | `actions` | none | `{ rows, settings }`: changes the AI may [propose](#proposed-changes) |
| | `earlierFiles` | `1` | How many earlier questions send their files again, so that a follow-up can be about them. `0` sends only the files of the question itself |
| | `modelReads` | `{}` | As in AI settings |
| | `maxOutputTokens` | none | Longest answer. With `ground`, the server decides |
| | `withoutKey` | `"ask"` | With `"cards"` and `ground`, a person without a key gets the closest page as it is |
| | `makeCards` | off | Same as [`makeCards` on the server](#server) |
| | `readQuestion` | off | Same as under [your own pages](#your-own-pages). Needs `ground` |
| `createKeyCheck` | `prompt` | `"Reply with the single word: ok"` | Question sent to test a key |
| | `maxOutputTokens` | `8` | Longest test answer |
| | `timeoutMs` | `20000` | The test stops after this time |
| | `keepFor` | 24 hours, 1 hour for `quota`, 0 for `failed` | How long a result is reused, in milliseconds, such as `{ "works": 86400000 }` |

### Which model reads what

A question asked with the person's own key takes its files along. When the usual model cannot read them, a model of another saved key that can is asked, for that question and its follow-ups. When no saved key can, the chat says so and nothing is sent.

| Models | Pictures | PDF | Videos |
| --- | --- | --- | --- |
| Gemini | yes | yes | yes |
| Claude | yes | yes | no |
| OpenAI | yes | yes | no |
| DeepSeek Flash | yes | no | no |
| Other DeepSeek models | no | no | no |

`modelReads` changes this for one model. Files that are together larger than 14 MB are first sent to the file store of Google with the person's own key; Google deletes them after 48 hours. The server route takes pictures and PDF files, and no videos.

## Messages

Keys of the `settings` prop of `<MessageList>`.

| Key | Default | What happens |
| --- | --- | --- |
| `look` | `"classic"` | Use `"window"` inside the chat window |
| `answerAllows` | `{ "lists": true, "tables": true, "code": true, "images": true, "links": true }` | A part set to `false` is never drawn |
| `showTime` | `false` | Shows the time. Only with the `"window"` look |
| `showModelLine` | `true` | Shows the model of an answer if the message has one |
| `userFoldLines` | `12` | Longer questions are folded. Only with the `"classic"` look |
| `questionPreviewChars` | `1200` | Longer questions are cut until opened. Only with the `"window"` look |
| `codeLanguages` | `["typescript", "javascript", "tsx", "json", "css", "html", "java", "sql", "markdown", "shell"]` | Languages shown in colour |
| `codeWrap` | `true` | Wraps long lines of code |
| `codeFoldLines` | `20` | Longer code is folded |
| `copiedMs` | `1500` | How long "Copied" shows |
| `bottomSlackPx` | `24` | This close to the end, the list follows new text |
| `rowSizeGuess` | `"6rem"` | Height assumed for messages that are not drawn yet |
| `locale` | browser language | Language of dates |
| `resetTimeFormat` | `{ "dateStyle": "medium", "timeStyle": "short" }` | Format of the time a limit ends |

## Chats store

Second argument of `createChatsStore(transport, options)`. The [chats guide](https://github.com/MateenKhan/assistant/blob/f757c1fc63dca1eee1bc001a987de0d9c4c4c96d/README.md#many-chats-kept-on-the-persons-device) explains its actions, export and saved format.

| Key | Default | What happens |
| --- | --- | --- |
| `backend` | `"device"` | Keeps chats in the browser. `"memory"` forgets them on reload |
| `databaseName` | `"assistant-chats"` | Name of the browser database for chats |
| `maxChats` | `1000` | Above this, new chats are not saved. None are deleted |
| `maxBytes` | `52428800` | The same limit by size. The default is 50 MB |
| `undoMs` | `7000` | How long delete and clear can be undone |
| `keepLoaded` | `3` | Chats held in memory |
| `searchLimit` | `50` | Most results of a chat search |
| `app` | `null` | Name of your app, written into saved and exported chats |
| `appVersion` | `null` | Version of your app, written there too |
| `languages` | `[]` | [Language files](languages.md) for the name of a new chat and for exports |
| `newChatName` | `"New chat"` | Name before the first question |
| `naming.nameWords` | `2` | Words in a name made from the first question |
| `naming.nameMaxWords` | `3` | Most words in a name from the server |
| `naming.nameMaxChars` | `28` | Most characters in a name |
| `naming.titleWords` | `10` | Words in a title made from the first question |
| `naming.titleMaxChars` | `80` | Most characters in a title |
| `naming.fillerWords` | [common English words](../packages/assistant/src/browser/chats/chat-words.ts) | Words left out of a name |
| `summaryWords` | `50` | Longest summary in the info |
| `summaryByModel` | `true` | A model writes the summary if you pass `summarise`. Otherwise it comes from the notes |
| `prices` | `null` | Shows the cost in the info |
| `contextLimit` | `null` | Tokens that count as full if the server sends no limit |
| `keepPreviews` | `false` | Keeps a small copy of attached pictures |
| `previewMaxSide` | `320` | Longest side of that copy in pixels |
| `previewMaxBytes` | `30000` | Largest size of that copy |

A `prices` value looks like this. Use the prices of your provider.

```json
{ "currency": "USD", "perTokens": 1000000, "models": { "my-model": { "in": 1, "out": 5, "cacheRead": 0.1, "cacheWrite": 1.25 } } }
```

## Texts

The easy way is a [language file](languages.md): plain JSON for every text at once, in any language. The keys below change the texts of one part and win over the files.

Pass only the texts you change. Each link shows every key and its default.

| Where | Texts |
| --- | --- |
| `panel.labels` | [`PANEL_LABELS`](../packages/assistant/src/chat/panel/panel-settings.ts) |
| `window.settings.labels` | [`WINDOW_LABELS`](../packages/assistant/src/chat/window/window-settings.ts) |
| `search.settings.labels` | [`SEARCH_DEFAULTS.labels`](../packages/assistant/src/chat/search/search-settings.ts) |
| `changeCards.labels` | [`CHANGE_CARDS_LABELS`](../packages/assistant/src/chat/changes/change-cards-settings.ts) |
| `settings.labels` of `<MessageList>` | [`MESSAGE_LIST_LABELS`](../packages/assistant/src/chat/messages/message-list-settings.ts) |

A text that holds a name or number, such as `exportAs`, is a function. Set it in code.

## Resize the chat

Set `window.resize` on AssistantPanel or `resize` on ChatWindow. For example, use `{ storageKey: 'designer-chat', initialPx: 420, minPx: 320, maxPx: 1100, expandedPx: 1100 }`. Give each pane its own storage key. Drag the left edge, use Left or Right, or double-click or press Home to reset. The expand button preserves the previous width. Phones keep their existing layout.

For a docked panel, supply its ref as `host` and set its CSS width to `min(100vw, var(--assistant-chat-width, 420px))`. A custom panel can render ChatResizeHandle with `expanded` and `onRestore`, or use the same usePaneSize hook as the editor for horizontal and vertical splitters.

## Server

Options of `createChatHandler`.

| Key | Default | What happens |
| --- | --- | --- |
| `chain` | required | Models to try, in order |
| `chatAccess` | `"signed-in"` | Only signed-in people can chat. `"everyone"` lets anyone chat at your cost. `"nobody"` turns the chat off |
| `systemPrompt` | `""` | Your instructions to the model |
| `offTopicRule` | `true` | Tells the model to answer only about your app |
| `fenceUserText` | `true` | Marks the person's text as data, not instructions |
| `makeCards` | off | Lets the AI [make cards](cards.md#cards-the-ai-makes) for its answers. Use `true` or `{ "max": 3, "when": "", "toolName": "show_cards" }`, which are the values `true` gives |
| `files` | off | Takes JPG, PNG, WebP and PDF files. Use `true` or `{ "maxFiles": 4, "maxBytes": 4000000 }`, which are the limits `true` gives |
| `maxTurns` | `100` | A request with more messages is refused |
| `maxSteps` | `5` | Most model steps in one answer when tools are used |
| `maxRetriesPerProvider` | `0` | Retries before the next provider |
| `anonymousPlanId` | `"anonymous"` | Plan of people who are not signed in |

A `chain` looks like this. OpenAI is tried when Claude is down or over its limit. A provider without a key is skipped.

```json
{ "chain": [{ "provider": "anthropic" }, { "provider": "openai", "model": "gpt-5.4-mini" }] }
```

| Provider | Environment variable | Model when you leave `model` out |
| --- | --- | --- |
| `anthropic` | `ANTHROPIC_API_KEY` | `claude-sonnet-5-5` |
| `openai` | `OPENAI_API_KEY` | `gpt-5.4-mini` |
| `google` | `GOOGLE_GENERATIVE_AI_API_KEY` | `gemini-3.5-flash` |
| `deepseek` | `DEEPSEEK_API_KEY` | `deepseek-v4-flash` |

The question box takes files up to 10 MB and the server up to 4 MB. Lower `maxFileBytes` or set `shrinkPicturesToPx` in the browser so that they match.

## Guest credits

[Examples](usage.md)

| Key | Default | What happens |
| --- | --- | --- |
| `enabled` | false | Send a random browser ID to your own server with createVisitor |
| `fingerprint` | false | Add a digest of device signals when enabled |
| `storageKey` | assistant-browser | Keep the same key to recognise returning browsers |
| `browserHeader` | x-assistant-browser | Header for the random ID |
| `deviceHeader` | x-assistant-device | Header for the device digest |
| `rates` | required | Match provider and model to inputUsdPerMillion and outputUsdPerMillion |
| `currencies` | required | Currency units per US dollar for each currency code |
| `inputSharePercent` | required | Expected share of input in a typical exchange |
| `tokensPerCredit` | required | Number of tokens represented by one credit |
| `grantOnce` | off | Give an amount once per rule id and scope when your server condition succeeds |

## Limits and credits

There are no limits by default. Pass `gate: createLimits(options)` to `createChatHandler` to add them.

| Key | Default | What happens |
| --- | --- | --- |
| `plans` | required | Messages a day for each plan. `monthlyCredits` is optional |
| `costs` | `[]` | Price of each model in credits. Every call costs at least 1 credit |
| `credits` | `false` | With `true`, a person without credits is refused |
| `monthlyCap` | no cap | Credits all people together can use in a month |
| `freePlans` | `["free"]` | Plans that count by `freeScopes` |
| `freeScopes` | `["account", "device", "ip"]` | Each of these has its own daily count. Device and IP count only if `authorize` returns them |
| `paidScopes` | `["account"]` | The same for all other plans |
| `storeTimeoutMs` | `2000` | If the store is slower, the question is refused |
| `keyPrefix` | `"assistant"` | Start of each key in the store |

```json
{
  "plans": [
    { "planId": "free", "messagesPerDay": 20 },
    { "planId": "pro", "messagesPerDay": 200, "monthlyCredits": 5000 }
  ],
  "costs": [{ "modelId": "claude-sonnet-5-5", "inputPerMillion": 300, "outputPerMillion": 1500 }],
  "monthlyCap": 1000
}
```

Know these before you rely on them.

- Counts are kept in the memory of one server process. They are lost on restart and are not shared between servers. Pass your own `store` to keep and share them.
- A plan that is not in `plans` gets the plan with the fewest messages.
- People who are not signed in share one daily count, because they have no account. [Public access](connect.md#public-access) explains what to do.

## Your own pages

The chat can answer only from your own pages. Pass `grounding` to `createChatHandler`. It needs a `search` made in code, as the [pages guide](https://github.com/MateenKhan/assistant/blob/f757c1fc63dca1eee1bc001a987de0d9c4c4c96d/README.md#answer-only-from-your-own-help-pages) shows.

| Key of `grounding` | Default | What happens |
| --- | --- | --- |
| `appName` | required | Name used in notes and in the prompt |
| `scope` | none | Your subject in one line. With `readQuestion`, a question outside it gets a note instead of an answer |
| `exampleQuestions` | `[]` | Offered after an off-topic question |
| `offTopicExamples` | `[]` | Questions to refuse. Needs an `embedder` |
| `offTopicExamplesAs` | `"document"` | Use `"query"` for models that take a question instruction |
| `answerCards` | off | Sends the [cards](cards.md) of the pages it found with the answer, such as `{ "max": 3 }` |
| `askBack` | `false` | Asks back when a question has two meanings. Needs `readQuestion` |
| `readQuestion` | off | A short model call that first understands typos, follow-ups and other languages |
| `readQuestion.about` | none | Your app in a few words |
| `readQuestion.featureNames` | none | Names the model should know |
| `readQuestion.earlierTurns` | `4` | Earlier messages it reads |
| `readQuestion.timeoutMs` | `5000` | After this time the question is searched as typed |

| Key of `grounding.settings` | Default | What happens |
| --- | --- | --- |
| `maxChars` | `2000` | Longer questions get a note |
| `repeatWindowMs` | `60000` | The same question again within this time gets a note |
| `burstPerMinute` | `5` | More questions in a minute from one known person are refused |
| `answerTopK` | `4` | Pages used for an answer. With chat memory, `cardsWhole` plus `cardsAsSummary` is used instead |
| `maxOutputTokens` | `600` | Longest answer |
| `offTopicMargin` | `0.05` | Off topic when an off-topic example is this much closer than your best page |
| `offTopicFloor` | `0` | Off topic when the best page scores below this |
| `strongMatch` | `2` | Above 1, a question outside `scope` is refused without a search. Otherwise this is the score it needs |
| `unsureFloor` | `0.5` | Least score when it is not sure that the question fits `scope` |
| `closestFloor` | `0` | Least score of a page offered when nothing was found |
| `wordFloor` | `0` | Least score when the search by meaning fails and words are used |
| `maxPinned` | `3` | Pages chosen with @ that are used |
| `pinnedCover` | `0.5` | Share of the question's words those pages must hold to skip the search |
| `askBackOptions` | `3` | Most choices when asking back |

`createGroundingHandler` serves the same pages to people who use their own key. It takes `grounding`, `authorize`, `chatAccess` and `log`, and `chatAccess` is `"signed-in"` by default. The [guide](https://github.com/MateenKhan/assistant/blob/f757c1fc63dca1eee1bc001a987de0d9c4c4c96d/README.md#bring-your-own-key-answered-from-your-entries) shows both parts.

## Page search

These functions make the `search` for your own pages.

| Function | Key | Default | What happens |
| --- | --- | --- | --- |
| `createKnowledgeSearch` | `settings.topK` | `3` | Pages found. The chat asks for `answerTopK` instead |
| | `settings.minScore` | `0.35` | Least score of the best page by meaning |
| | `settings.relativeFloor` | `0.6` | A page must reach this share of the best score |
| | `settings.keywordMinScore` | `0.25` | Least score of the best page by words |
| | `settings.fusionK` | `60` | A higher number makes the rank count less when both searches are joined |
| | `settings.fusionDepth` | `20` | Pages taken from each search before joining |
| | `settings.keywordWeight` | `1` | Weight of the search by words |
| `createHttpEmbedder` | `baseUrlName` | required | `"EMBEDDINGS_BASE_URL"` or `"OPENAI_BASE_URL"`, the variable that holds the address |
| | `apiKeyName` | none | Name of the variable that holds the key |
| | `model` | required | Name of the model, stored with the vectors |
| | `requestModel` | none | Model name sent to the service |
| | `queryPrefix` | `""` | Text put before a question |
| | `documentPrefix` | `""` | Text put before a page |
| | `queryTimeoutMs` | `3000` | Longest wait for a question |
| | `documentTimeoutMs` | `30000` | Longest wait for pages |
| | `batchSize` | `32` | Pages in one request |
| `createAiSdkEmbedder` | `provider` | `"google"` | Or `"openai"` |
| | `model` | [set for each provider](../packages/assistant/src/server/knowledge/ai-sdk-embedder.ts) | Embedding model |
| | `batchSize` | `64` | Pages in one request |
| | `retries` | `3` | Tries after a failure |
| | `timeoutMs` | `30000` | Longest wait for one request |
| | `backoffMs` | `500` | First pause between tries |
| `startKnowledgeSync` | `batchSize` | `8` | Pages in one step |
| | `pauseMs` | `250` | Pause between steps |
| | `retryMs` | `300000` | Pause after a failure |
| | `warm` | `true` | Sends one short text first to wake the service |
| `createPgVectorStore` | `table` | `"assistant_vectors"` | Name of the PostgreSQL table |

## Chat memory

Short notes replace old messages, so long chats use fewer tokens. It is off by default and `"memory": {}` turns it on. The browser must send the notes back, which the [chats store](#chats-store) does. The [memory guide](https://github.com/MateenKhan/assistant/blob/f757c1fc63dca1eee1bc001a987de0d9c4c4c96d/README.md#chat-memory) explains it.

| Key of `memory.settings` | Default | What happens |
| --- | --- | --- |
| `historyRule` | `"cheapest"` | Sends old messages or notes, whichever costs less. `"hot-turns"` sends messages while the last answer is recent |
| `hotMs` | `300000` | What counts as recent for providers without a known cache time |
| `wholeTurns` | `8` | Most old questions sent with their answers |
| `turnsTokenLimit` | `1500` | Most tokens of those |
| `turnsBlock` | `4` | They are dropped in groups of this size |
| `maxNotes` | `40` | Most notes read from the browser |
| `notesPerTopic` | `3` | Above this, notes of one topic are joined |
| `notesTokenLimit` | `600` | Above this, notes are joined or the oldest is dropped |
| `topicChars` | `60` | Length of a topic |
| `noteQuestionChars` | `160` | Length of the question in a note |
| `noteAnswerChars` | `240` | Length of the answer in a note |
| `noteAnswerLines` | `2` | Lines of the answer in a note |
| `notePages` | `4` | Pages in a note |
| `pageTitleChars` | `80` | Length of a page title |
| `pageSummaryChars` | `160` | Length of a page summary |
| `cardsWhole` | `2` | Pages sent as text |
| `cardChars` | `900` | Length of that text |
| `cardsAsSummary` | `3` | Further pages sent as one line |
| `repeatAnswers` | `true` | A first question asked before gets the saved answer without an answer call. Needs `readQuestion` |
| `repeatAnswerEntries` | `500` | Saved answers |
| `repeatAnswerLifetimeMs` | `86400000` | How long they last. The default is 1 day |
| `nameWords` | `3` | Words in the name of a chat |
| `titleWords` | `8` | Words in the title of a chat |
| `summaryWords` | `50` | Words in the summary of a chat |
| `charsPerToken` | `3` | Used to estimate tokens |

## Proposed changes

The AI can propose changes that the person approves. Pass `actions` with `rows` to `createChatHandler`, or to `createOwnKeyTransport` for people who use their own key, and `actionHost` to the panel. Rows hold functions, so they are written in code.

| Key of `actions.settings` | Default | What happens |
| --- | --- | --- |
| `notesToolName` | `"note_assumptions"` | Name of the tool the model uses for assumptions and open questions |
| `refuseUnknownArguments` | `true` | Refuses a change with a value you did not define |
| `promptHeading` | `"Actions"` | Heading of the list of actions in the prompt |
| `noModelLabel` | `"No model answered, so nothing was understood or changed."` | Text returned by `runActions` when no model answers |

## Compare

`CompareView` from `@jugaaadi/assistant/compare` sends one question to several models. [Try it](https://assistant.jugaaadi.com/compare).

| Key of `settings` | Default | What happens |
| --- | --- | --- |
| `combine` | `true` | The leading model writes one answer from all |
| `target` | `"all"` | Who answers the next message |
| `labels` | [`DEFAULT_COMPARE_LABELS`](../packages/assistant/src/compare/compare-settings.ts) | Every text. Your value replaces the whole list |

Its server is `createCompareHandler`. It takes `models`, a list like `chain`, and asks all of them. It shares `chatAccess`, `systemPrompt`, `offTopicRule`, `fenceUserText`, `maxTurns`, `maxSteps`, `maxRetriesPerProvider` and `anonymousPlanId` with [the chat server](#server), with the same defaults. It adds `combine`, which is `true`, and `combineInstruction`, the instruction for the joint answer. Each model counts as one message in the limits, and so does the joint answer.

## Video editor

`VideoEditor` and `MusicComposer` come from `@jugaaadi/assistant/video-editor` and need `@jugaaadi/assistant/video-editor.css`. [Try the editor](https://assistant.jugaaadi.com/video-editor) or read the [editor guide](https://github.com/MateenKhan/assistant/blob/f757c1fc63dca1eee1bc001a987de0d9c4c4c96d/README.md#3-the-video-editor-and-music-composer).

## Feature flags

`resolveAssistantConfig(json)` fills in these defaults and returns the result. **The panel and the server do not read it.** Your code acts on it.

| Key | Default | What your app does with it |
| --- | --- | --- |
| `chatAccess` | `"signed-in"` | Pass it to `createChatHandler`. On its own it protects nothing |
| `features.files` | `false` | Nothing to load yet. `@jugaaadi/assistant/files` is empty |
| `features.compare` | `false` | Import `@jugaaadi/assistant/compare` when `true` |
| `features.pictures` | `false` | Nothing to load yet. `@jugaaadi/assistant/pictures` is empty |
| `usage.visitor` | off | Browser ID, fingerprint and custom headers for createVisitor and createVisitorReader |
| `usage.pricing` | none | Rates, currencies and credits used by estimateAllowance |
| `features.chatGPTPlan` | `false` | Enable a local plan integration on your development machine |
| `features.videoEditor` | `false` | Import `@jugaaadi/assistant/video-editor` when `true` |
| `colours` | `{}` | Pass it to the panel as `colours` |
| `themeMode` | `"auto"` | Pass it to the panel as `mode` |

## Code only

JSON cannot hold functions and objects. Pass these in code.

| Where | Key | What it does |
| --- | --- | --- |
| `<AssistantPanel>` | `approvals` | Apply your confirmation rules before making changes |
| | `providerControl` | Show the selected AI provider and model |
| | `window.onResponseFeedback` | Receive a like or dislike for a reply in your app |
| | `window.retryOnDownvote` | Offer another answer after a dislike |
| `<AssistantPanel>` | `transport` | Required. Sends questions. Made by `createServerTransport` or `createOwnKeyTransport` |
| | `renderMessages` | Required. Draws the messages |
| | `onSignIn` | Called when the person presses Sign in |
| | `actionHost` | Its `apply` and `undo` carry out proposed changes. Draw them with `view.renderChanges`. Without it they can only be read |
| | `onFocusChange` | Called when a proposed change comes into focus |
| | `parseWithoutAI` | Turns a message into changes without a model |
| | `search.onOpen` | Called when a search result is opened |
| `window` | `chats` | The store from `createChatsStore` |
| | `loadMentions` | Loads the @ list when @ is first used |
| | `banner` | Your own line under the header |
| | `onClose` | Called by the close button, Escape and Back |
| | `onSize` | Called by the wider and taller buttons |
| | `onFeedback` | Called by the helpful and not helpful buttons |
| `settings` | `tooManyFiles` | Text with the most files allowed |
| | `removeFileLabel` | Text with the name of the file |
| `aiSettings` | `vault` | Required. The key store from `createKeyVault` |
| | `keyCheck` | Required. The check from `createKeyCheck` |
| | `onChange` | Required. Gets the new settings |
| | `credits` | Credits left and the credit models |
| `<MessageList>` | `messages`, `streamingId`, `waiting` | What to draw. `messageMedia(message.files)` gives a message its [pictures and videos](connect.md#files) |
| | `actions` | Answer again, helpful and edit |
| | `onAsk` | Called when a suggested question is tapped |
| | `renderCards` | Draws the [cards](cards.md) under an answer |
| | `settings.formatters` | Your formatter for each code language |
| | `settings.clipboard` | Replaces the browser clipboard |
| `createChatsStore` | `backend` | Your own storage in place of `"device"` or `"memory"` |
| | `summarise`, `makePreview`, `parseWithoutAI` | Write a summary, make a small picture, understand without a model |
| | `now`, `newId` | The clock and the ids |
| `createServerTransport` | `url` | Required. Address of your server |
| | `headers` | Request headers, or a function that returns them |
| | `context` | Returns a text about the current page |
| | `fetch` | Replaces `fetch` |
| `createOwnKeyTransport` | `ground` | Your pages, from `createServerGrounding` with `url`, `headers` and `fetch` |
| | `device`, `run` | Replace the phone check and the model call |
| `createChatHandler` | `authorize` | Returns the person, or `null` if not signed in |
| | `systemPrompt` | Can be a function that gets the person and the page |
| | `gate` | The limits from `createLimits` |
| | `tools` | AI SDK tools |
| | `actions` | Changes the AI may propose |
| | `providers`, `log` | The provider list and the logger |
| `grounding` | `search`, `embedder` | The search and the model that reads meaning |
| | `onMiss`, `suggest` | Called for a question without an answer, and to offer others |
| | `pinned`, `covers` | Finds pages chosen with @, and says whether they are enough |
| `memory` | `topicOf`, `summaryOf`, `noteOf`, `decide`, `answerStore`, `cacheRows` | Replace these parts. `answerStore` can be `false` |
| `createLimits` | `store`, `now` | Where counts are kept, and the clock |
| `createCompareHandler` | `costRank`, `readKey` | Picks the leading model, and reads a key |
