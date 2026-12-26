# Working on this repo (@jugaaadi/assistant)

An in-app AI assistant library for React 18 and 19: a chat panel, a Node server part, and add-ons that load only when imported. MIT, published to npm as `@jugaaadi/assistant`. pnpm workspace: the library in `packages/assistant`, the demo and its browser tests in `apps/demo`, repo checks in `tools/checks`.

## Commands

- `pnpm install`, `pnpm build` (all packages), `pnpm test` (unit tests), `pnpm check` (repo rules), `pnpm e2e` (browser tests).
- `pnpm check` must pass before every commit.

## Code

- No comments in code. The only exceptions start with a marker the comment check allows: `// keep:` for code deliberately kept dead, a simpler version measured and rejected, or a line that silently does nothing; `/// <reference`; `// @ts-expect-error`; `/* @vite-ignore */`.
- No file over 2,000 code lines; aim for 500.
- Naming: `camelCase` functions and variables; `PascalCase` components and types; `SCREAMING_SNAKE_CASE` for module-level constants only. Component files are PascalCase `.tsx` named for their export (`ChatPanel.tsx`); every other file, test file and folder is kebab-case.
- One module, one job. Use what a module exports; never reach into another module's internals.
- Domain logic is pure functions; side effects stay at the edges.
- Deep-copy with `structuredClone`, never a JSON round-trip.
- `packages/assistant/tsconfig.json` excludes `src/video-editor` because the editor is type-checked by `tsconfig.video-editor.json` with its own strictness (`noUncheckedIndexedAccess` off); `pnpm -C packages/assistant typecheck` runs both.

## Features and settings

- Every feature is a setting in `AssistantConfig` (`packages/assistant/src/config/`) with a default. Nothing is on unless its default or the caller says so.
- Add-ons are separate entries (`files`, `compare`, `pictures`, `video-editor`) and load only when imported. The main entry never imports an add-on.
- A new entry is a new folder under `packages/assistant/src`, a row in the `ENTRIES` list in `vite.config.ts`, and a line in the `exports` map of `package.json`.
- react, react-dom and zustand stay external.

## Interface

- Buttons are icon-only with an `aria-label`. Every control has a `data-testid`.
- Colours only through CSS variables named by job: page, panel, line, text, quiet text, accent, waiting, danger, assistant, added line, removed line, code colours. Each has a light and a dark value in `packages/assistant/src/styles.css`. Icons take their colours from the same variables. No colour literal anywhere else.
- When a pane narrows, controls move to their own row; nothing clips, overlaps or scrolls sideways.

## Keys and secrets

- API keys come only from environment variables on the server, or from the user's own browser store. Never in any file, never printed, never logged, never sent to the browser.
- Provider keys are read only as `process.env.<NAME>` inside `packages/assistant/src/server/env.ts`, which hands out only whether a key is set. `pnpm check` enforces this and scans for anything that looks like a key.
- No `.env` file is ever tracked.

## Tests

- Every change gets a test, written red first: break it, watch it fail for the right reason, put it back.
- Anything visible is tested in the browser on desktop and on phone (the `desktop` and `phone` projects).
- A test is never loosened: no deleted assertion, widened tolerance or skipped case. Stricter is always allowed.
- A scan that matches nothing looks like a scan that finds nothing: prove every check finds a planted hit.
- One browser run at a time, machine-wide. The Playwright setup takes the lock at `TEST_SLOT_LOCK` (or `.git/test-slot.lock`) and refuses a second run, naming the holder. Never delete a lock whose holder is still running.
- Workers 5, retries 0.

## Ports

- Dev, preview and test servers take `TEST_PORT`, default 5300. Never 5173 or 4173.
- Take the first free port from 5300 upward. Stop every server you start.

## Git

- Default branch `main`.
- Never: `git checkout --`, `git restore`, `git reset --hard`, `git stash`, `git checkout-index`, `git rm`, `git clean`, `git add -A`, a bare `git commit`, `git rebase`, force push.
- Commit with explicit paths: `git commit <paths> -m "..."`.
- Releases: bump the version and add a `CHANGELOG.md` entry; when that reaches `main`, the publish workflow builds, tests and publishes any version not already on npm, with provenance. Ordinary pushes publish nothing.
- Never rename a file to a name equal to the old one ignoring letter case (icons.tsx to Icons.tsx): on Windows git keeps both spellings. Pick a name that differs in more than case.
- The package marks only CSS as having side effects: an import kept only for what it does when loaded is dropped from the build without a word. Install through an exported call instead.
