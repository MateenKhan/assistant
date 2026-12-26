# Any language

This page is for version 0.5.0 or later.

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
