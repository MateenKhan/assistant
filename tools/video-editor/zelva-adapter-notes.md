# Zelva adapter notes: camera lane and design part

The library copy of the video editor no longer carries Zelva's camera lane or its film parts. Every removed file still exists in Zelva (`src/` at 1c2dc4856b2253769858b7ec0ad9884c5e555db7). Zelva gets the same behaviour back by passing the rows below to `installEditorHost` / `EditorHostProvider`.

## Removed from the library

| file or part | what it did |
| --- | --- |
| `animate/tracks/camera-tracks.ts` | shot clip ids (`shot-<key>`), camera track of a shot, "Add a shot", track rank for shots, replay on layout change |
| `animate/tracks/shot-landing.ts` | dragging a shot along or between camera tracks, holds before shots, events riding with a moved shot |
| `animate/animate-actions.ts` | shot blocks, plan and wall seconds, shifting film events |
| `animate/animate-model.ts` | camera blocks and event blocks |
| `ZELVA_LANE_LABEL` in `animate/zelva-lane.ts` | the camera lane's label "Zelva" |
| `camera` entry of `TRACK_SOURCES`, `CLIP_KINDS`, `LANDS_ON` | the camera lane in the track list and clip drag |
| "Doors / drawers" and "Reveal & style" in the camera track menu (`laneEventActions` in `TrackHeader.tsx`) | opened the event library from the camera lane |
| film parts `loops`, `speed`, `shots`, `events`, `paths`, `design` in `animate/film-file.ts` | the camera, event and design state in a `.zelva` film |
| `filmFileName`, `openFilmFile`, `ensureInteriorEditorHost` in `animate/film-file.ts` | Zelva scene title and opening the animate screen |
| shot table check in `cutting-room/model/edit-content.ts` | a film counted as having content when its shots differed from the default |

## What the library does now

- Track list: built-in kinds `video`, `text`, `overlay`, `audio`, after every `host.tracks` row in the order given. A host row gets a track header, "Add to <label>" (runs `addRow`), new tracks, removal and drag landing through `span` and `place`. No switch changes.
- Saved track layout keeps the rows of any kind it does not know (a Zelva `camera` order and `shot-*` assignments survive a library round trip).
- Film file: kind from `host.fileKind` (default `film`), extension from `host.fileExtension` (default `.avef`), fallback name from `host.name`. Built-in parts `media`, `music`, `tracks`, `text`, `sound`, then every `host.filmParts` row: `read(raw)` on open when the part is present, `write()` on save when `kept()` is true. Any other part in an opened file is kept untouched and written back as it came.
- Content: a film has content when a built-in part (`text`, `media`, `music`) or any `host.filmParts` row says so through `hasContent(raw)`; a part no row knows counts as content so it is never dropped.
- Change watching (`watchFilm`) covers the built-in parts only: `EditorFilmPart.stores` is a list of names, so the library cannot subscribe to host stores. Zelva should keep its own watch on its stores, or the contract should take subscribe functions (open question for the lead).

## Rows Zelva passes

```ts
installEditorHost({
  name: 'Zelva',
  fileExtension: '.zelva',
  fileKind: 'film',
  tracks: [
    {
      kind: 'camera',
      label: 'Zelva',
      clipIds: shotClipIds,
      span: (clipId) => {
        const span = shotSpanMs(clipId);
        return span ? { startMs: span.startMs, endMs: span.startMs + span.lengthMs } : null;
      },
      place: (clipId, startMs) => placeShot(clipId, cameraTrackOf(shotKeyOf(clipId) ?? 0), startMs),
      addRow: () => addShotsTo(useTracks.getState().order.camera[0]),
    },
  ],
  filmParts: [
    { id: 'loops', stores: ['useEventLoops'], kept: () => true, write: savedEventLoops,
      read: (raw) => loadEventLoops(raw, new Set(useFilmEvents.getState().events.map((event) => event.id))),
      hasContent: (raw) => Array.isArray(raw) && raw.length > 0 },
    { id: 'speed', stores: ['useCameraMoves'], kept: () => true, write: () => useCameraMoves.getState().speed,
      read: (raw) => useCameraMoves.setState({ speed: raw as number }), hasContent: () => false },
    { id: 'shots', stores: ['useShotLibrary'], kept: () => true, write: savedShots,
      read: (raw) => applyShots(shotsOf(raw)), hasContent: hasShots },
    { id: 'events', stores: ['useFilmEvents'], kept: () => true, write: () => useFilmEvents.getState().events,
      read: (raw) => loadFilmEvents(eventsOf(raw) ?? []), hasContent: (raw) => Array.isArray(raw) && raw.length > 0 },
    { id: 'paths', stores: ['usePathStore'], kept: () => true, write: savedPaths,
      read: (raw) => { const paths = pathsOf(raw); if (paths) usePathStore.setState(paths); }, hasContent: () => false },
    { id: 'design', stores: DESIGN_FILM_PART.stores, kept: () => true, write: () => DESIGN_FILM_PART.write().design,
      read: readDesignPart, hasContent: (raw) => raw !== undefined },
  ],
});
```

`shotClipIds`, `shotSpanMs`, `placeShot`, `cameraTrackOf`, `shotKeyOf`, `addShotsTo` come from Zelva's `animate/tracks/camera-tracks.ts` and `shot-landing.ts`; `savedShots`, `savedPaths`, `shotsOf`, `eventsOf`, `pathsOf` and `hasShots` from Zelva's `animate/film-file.ts` and `cutting-room/model/edit-content.ts`; `applyShots` is the `useShotLibrary.setState` block of Zelva's `applyFilm`. Zelva's camera track menu entries ("Doors / drawers", "Reveal & style") need a menu hook in `EditorTrackKind`, which the contract does not have yet. Events must be read before loops: list `events` before `loops` if the order matters to Zelva.
