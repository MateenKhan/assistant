# @jugaaadi/assistant

An in-app AI assistant for React 18 apps: a chat panel, a Node server part that talks to AI providers, and add-ons that load only when you import them.

```sh
pnpm add @jugaaadi/assistant
```

## Entries

| Import | What it holds |
| --- | --- |
| `@jugaaadi/assistant` | The chat panel and the `AssistantConfig` settings with their defaults |
| `@jugaaadi/assistant/server` | The Node part that talks to AI providers |
| `@jugaaadi/assistant/files` | Not built yet: an empty placeholder for the file browser and code editor add-on |
| `@jugaaadi/assistant/compare` | Several models on one task, side by side |
| `@jugaaadi/assistant/pictures` | Not built yet: an empty placeholder for the image generation add-on |
| `@jugaaadi/assistant/video-editor` | Video editor add-on |
| `@jugaaadi/assistant/styles.css` | The stylesheet, with light and dark colours |
| `@jugaaadi/assistant/video-editor.css` | The video editor stylesheet, scoped to the editor root |

## Keys

API keys are read only from environment variables on your server, or from the user's own browser store. They are never written to a file and never printed.

## Licence

MIT, see `LICENSE`.
