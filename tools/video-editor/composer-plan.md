# Music composer page: copy plan

Source: Zelva `src/` at `1c2dc4856b2253769858b7ec0ad9884c5e555db7`. Entry: `composer-app/main.tsx` (the standalone composer page: `startStandaloneComposer()` then `<StandaloneComposer />`). Paths below are relative to `src/` in Zelva and to `packages/assistant/src/video-editor/` here.

## Closure

| measure | files | lines |
| --- | --- | --- |
| full static closure of `main.tsx`, every edge followed (includes the 3D design app through the cut edges) | 1,619 | 177,161 |
| closure stopped at the edges cut below (what the composer page really needs) | 570 | 56,609 |
| of that, already copied with the editor | 558 | 55,868 |
| new in this copy | 12 | 741 |

Measured with the TypeScript pre-processor (static and dynamic `import`, CSS imports included); packages outside `src/` are external. The composer engine (`packages/composer`, 53 files, pads included), the beat pads (`cutting-room/beatmaker`), `composer-app/play-clock.ts` and `composer-app/play-end.ts` were already copied.

Packages the page needs: react, react-dom, zustand, mediabunny, `@jugaaadi/advance-scroll-input`, `@fontsource/*` font files (all already needed by the editor).

## Copied (unchanged)

| file | lines |
| --- | --- |
| composer-app/main.tsx | 17 |
| composer-app/local-host.ts | 57 |
| composer-app/StandaloneComposer.tsx | 72 |
| composer-app/StandaloneComposer.module.css | 174 |
| composer-app/ComposerSplit.tsx | 104 |
| composer-app/StandaloneTimeline.tsx | 31 |
| composer-app/timeline-host.tsx | 198 |
| composer-app/timeline-overlay.tsx | 12 |
| composer-app/HistoryButtons.tsx | 16 |
| composer-app/tablet-layout.ts | 18 |
| composer-app/share-tutorial.ts | 29 |
| composer-app/tutorial-address.ts | 13 |

`composer-app` was already a staged folder; `staging.json` is unchanged. Not copied: `composer-app/cloud/` (21 files, 1,990 lines, the hosted songs service) and the HTML entries outside `src/` (`composer/index.html`, `composer/tutorial/index.html`).

## Edges

Every edge from the new files lands on a copied file or a package, except the two into `cloud/`. The other 35 cut edges are reached only through files the editor already copied; they are classified by the same rules as the editor plan and are listed so the composer page's whole boundary is in one place.

### New edges (from the copied composer files)

| from | to | verdict |
| --- | --- | --- |
| composer-app/local-host.ts | composer-app/cloud/cloud-slot.ts (`CloudSongSlot`, the composer's `FileRowSlot`) | HOST SLOT `songs` |
| composer-app/local-host.ts | composer-app/cloud/song-visit-store.ts (dynamic, `startSongVisit(location.search)`) | HOST SLOT `songs` |

### Cloud folder edges (not copied; they define the `songs` slot)

| cloud files | Zelva module | verdict |
| --- | --- | --- |
| song-api, song-links-api, shared-song-api, song-media-api, song-listen-media-api, listen-file, song-store, song-visit-store, song-refusal, MySongs, SongSharePop | designs/request.ts (fetch wrapper, `Answer`) | HOST SLOT `songs` |
| song-refusal | designs/refusal.ts (quota and plan refusals) | HOST SLOT `songs` |
| song-link-address | designs/share-address.ts (share code parameter) | HOST SLOT `songs` |
| CloudSongButtons, song-visit-store, SongVisitLine, SongSharePop | account/session-store.ts (signed in, sign in) | HOST SLOT `songs` |
| CloudSongButtons | account/ProPrompt.tsx (upgrade prompt) | HOST SLOT `songs` |
| (copied targets: packages/share, packages/saving, packages/composer, components, ui) | already in the library | none |

### Edges already cut by the editor plan, reached through copied files

| from | to | verdict |
| --- | --- | --- |
| animate/animate-actions.ts | animate/legacy/watch/speed-clock.ts, animate/legacy/watch/watch-replay.ts | DROP |
| animate/animate-actions.ts | camera-kit/film-events/film-events.ts, camera-kit/shots/library/sequence.ts | DROP |
| animate/animate-actions.ts | camera-screen/film-event-parts.ts, film-events-store.ts, library-shot.ts, shot-library-store.ts | DROP |
| animate/animate-actions.ts | camera-unit/move-store.ts | DROP |
| animate/animate-actions.ts | scene/document.ts, scene/store.ts | DROP |
| animate/animate-model.ts | camera-kit/film-events/film-events.ts, camera-kit/shots/library/resolve.ts, sequence.ts, shot-table.ts | DROP |
| animate/animate-model.ts | camera-screen/shot-library-store.ts | DROP |
| animate/tracks/camera-tracks.ts | animate/legacy/watch/watch-replay.ts, camera-screen/library-shot.ts, camera-screen/shot-library-store.ts | DROP |
| animate/tracks/shot-landing.ts | animate/legacy/watch/watch-replay.ts, camera-kit/shots/library/sequence.ts, camera-screen/film-events-store.ts, camera-screen/shot-library-store.ts | DROP |
| animate/desktop/AnimateToolGrid.tsx | account/paid-mark.ts | HOST SLOT (plan) |
| animate/phone/PhoneToolBar.tsx | account/paid-mark.ts | HOST SLOT (plan) |
| components/PaidBadge.tsx | account/feature-gates.ts, account/paid-mark.ts | HOST SLOT (plan) |
| components/NumberField.tsx | viewer/preview-session.ts, viewer/useScrubFadeEffect.ts | COPY (pure helper) |
| components/RangeSlider.tsx | viewer/preview-session.ts | COPY (pure helper) |
| cutting-room/host/hosted.ts | hosted-buckets.ts | HOST SLOT (account) |
| export/capture/download.ts | analytics/track.ts | HOST SLOT (analytics) |
| ui/SuggestPicker.tsx | glossary/GlossaryButton.tsx | HOST SLOT (glossary) |
| ui/SuggestPicker.tsx | search/deferred-rank.tsx, search/rank.ts | COPY (pure helper) |

Counts: 37 cut edges in all. New: 2 (both HOST SLOT `songs`), plus 22 cloud edges grouped above into 5 Zelva modules, all HOST SLOT `songs`. Through copied files: 35 (DROP 23, HOST SLOT 7, COPY 5), already open in the editor type check.

## The `songs` slot

The composer engine already has the seam: `ComposerHost.FileRowSlot` (a component drawn in the music file row) and `ComposerHost.musicFiles`. The library page should take one optional `songs` setting and draw nothing when it is absent.

```ts
type SongSummary = { id: string; title: string; version: number; updatedAt: string };
type SongRef = { username: string; slug: string; code: string };
type SongRole = 'edit' | 'view' | 'preview';
type SongRefusal = { kind: 'quota' | 'private-needs-plan' | 'conflict' | 'signed-out' | 'other'; message: string };
type SongAnswer<T> = { ok: true; value: T } | { ok: false; refusal: SongRefusal };

type SongsSlot = {
  signedIn: () => boolean;
  signIn: () => void;
  save: (song: { id: string | null; title: string; version: number; music: unknown }) => Promise<SongAnswer<SongSummary>>;
  list: () => Promise<SongAnswer<readonly SongSummary[]>>;
  open: (id: string) => Promise<SongAnswer<{ song: SongSummary; music: unknown }>>;
  rename: (id: string, version: number, title: string) => Promise<SongAnswer<SongSummary>>;
  remove: (id: string) => Promise<SongAnswer<true>>;
  share: {
    links: (songId: string) => Promise<SongAnswer<{ links: readonly { id: string; role: SongRole; url: string }[]; mayEdit: boolean }>>;
    create: (songId: string, role: SongRole) => Promise<SongAnswer<{ id: string; role: SongRole; url: string }>>;
    change: (songId: string, linkId: string, role: SongRole) => Promise<SongAnswer<true>>;
    remove: (songId: string, linkId: string) => Promise<SongAnswer<true>>;
  };
  listen: {
    refOf: (search: string) => SongRef | null;
    open: (ref: SongRef) => Promise<SongAnswer<{ title: string; role: SongRole; version: number; music: unknown }>>;
    saveShared: (ref: SongRef, version: number, music: unknown) => Promise<SongAnswer<number>>;
    audioAddress: (ref: SongRef, renderId: string) => Promise<SongAnswer<string>>;
  };
  media?: { upload: (songId: string, file: Blob) => Promise<SongAnswer<string>>; list: (songId: string) => Promise<SongAnswer<readonly { id: string; name: string; rendered: boolean }[]>> };
  upgrade?: () => void;
};
```

Zelva's implementation of each part, for whoever writes the Zelva adapter: save, list, open, rename, remove call `/api/music/songs` (`/item?id=` for one song); share calls `/api/music/links`; listen calls `/api/music/shared` and `/api/music/shared/media/read`; media calls `/api/music/media`. Link kinds are Editor (edit), Viewer (view) and Listen only (preview, the player page).

## Zelva names that must become settings

| where | value | becomes |
| --- | --- | --- |
| composer-app/local-host.ts | storage key `composer-music` (the song kept between visits) | `storageKeyPrefix` |
| composer-app/StandaloneComposer.tsx | storage key `composer-page-tool` | `storageKeyPrefix` |
| composer-app/ComposerSplit.tsx | storage key `composer-page-pads-share` | `storageKeyPrefix` |
| packages/composer/ComposerWorkspace.tsx | storage key `composer-pads-share` | `storageKeyPrefix` |
| packages/composer/tutorial-store.ts | storage key `composer-tutorial-best` | `storageKeyPrefix` |
| composer-app/tutorial-address.ts | route `/composer/tutorial` | `tutorialPath` |
| composer-app/share-tutorial.ts | tutorial link `location.origin + /composer/tutorial/`, share title "Learn to play music on pads" | `tutorialUrl`, `tutorialShareTitle` |
| composer-app/main.tsx | mount element id `root`, address read from `location.pathname` and `location.search` | a `mount(element, settings)` call that takes the address |
| composer-app/local-host.ts | spreads `INTERIOR_COMPOSER_HOST` (editor host, account) | the library's own composer host |
| packages/composer/music-file.ts | file extension `.zelva`, file name `composed-music.zelva`, kind `music` | `musicFile.extension`, `musicFile.name` (kind stays) |
| packages/composer/ComposerOptions.tsx | words "Save the music as a Zelva file", "Open a Zelva music file", caption `.zelva` | `appName` and `musicFile.extension` |
| packages/composer/music-file.ts | message "it is not a Zelva music file ... ends in .zelva" | `appName` and `musicFile.extension` |
| cloud (not copied) | storage keys `composer-cloud-song`, `composer-music-before-share`; page `/composer/` with `user`, `slug` and share code parameters | inside the `songs` slot |

## Paid gate

The standalone page has no paid gate: `STANDALONE_HOST` sets `mayKeepMusic: () => true`, overriding the editor host. Inside the video editor the same composer is gated by `film-music-maker` (`animate/composer-host.ts`, `editorHost().account.passGate`), the same id that guards the beat pads. The tool grid still draws paid marks through `account/paid-mark.ts` (editor plan HOST SLOT). Online songs are limited by the server, not a gate id: refusals `quota` and `private-needs-plan` show the upgrade prompt (`account/ProPrompt.tsx`).

## Type check

Editor type check: 110 errors before, 112 after. The 2 new errors are the two `songs` edges in `composer-app/local-host.ts` (`./cloud/cloud-slot`, `./cloud/song-visit-store`).
