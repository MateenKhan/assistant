import { type CSSProperties, lazy, type PointerEvent, Suspense, useEffect, useMemo } from 'react';
import { IconButton } from '../../components/IconButton';
import { IconPlus } from '../../components/EditorIcons';
import { sharedAudioContext, wakeAudioOnTouch } from './audio-unlock';
import { ComposerPad, type KeyColour, type PadFace, type PadHandlers, type PadStar } from './ComposerPad';
import { ComposerStrip } from './ComposerStrip';
import styles from './composer.module.css';
import { bendPad, hitPad, liftAllPads, liftPad, warmAudio } from './composer-engine';
import { type FavouriteKit, PADS_PER_INSTRUMENT, PADS_PER_ROW, sampleKey } from './composer-model';
import { removeFavouriteAt, toggleFavourite, useComposer } from './composer-store';
import { padKeyOf, patchComposerUi, pickFavourites, useComposerUi } from './composer-ui';
import { favouriteCount, soundOfPad } from './favourites';
import { heardType, typePadNames } from './instrument-types';
import {
  FAVOURITES_INSTRUMENT,
  heardAllNotes,
  heardChords,
  instrumentRow,
  padChordName,
  padInKey,
  padLabel,
  padOnWhiteKey,
  padShade,
  showsKeyboard,
} from './instruments';
import { loadSamples } from './sample-voices';
import { useTutorial } from './tutorial-store';

const SamplerPanel = lazy(() => import('./SamplerPanel'));
const ComposerTutorial = lazy(() => import('./ComposerTutorial'));
const PadCues = lazy(() => import('./TutorialCues').then((module) => ({ default: module.PadCues })));

const FLASH_MS = 160;
const REPEAT_GUARD_MS = 30;

const BEND_DEAD_ZONE_PX = 6;
const BEND_SPAN_PX = 40;
const BEND_SPAN_CENTS = 50;
const MOST_BEND_CENTS = 50;
const FLASH_FRAMES: Keyframe[] = [
  { filter: 'brightness(1.9)', transform: 'scale(0.96)' },
  { filter: 'brightness(1)', transform: 'scale(1)' },
];
const DISPLAY_ORDER: readonly number[] = Array.from({ length: PADS_PER_INSTRUMENT }, (_, index) => {
  const row = Math.floor(index / PADS_PER_ROW);
  return (PADS_PER_INSTRUMENT / PADS_PER_ROW - 1 - row) * PADS_PER_ROW + (index % PADS_PER_ROW);
});
const PITCH_ORDER: readonly number[] = Array.from({ length: PADS_PER_INSTRUMENT }, (_, pad) => pad);
const BLACK_KEY_SPAN = 0.6;
const WHITE_KEY_SPAN = 1;

type KeyPlace = { readonly at: number; readonly span: number };
type KeyboardLayout = { readonly keys: readonly KeyPlace[]; readonly total: number };

function keyboardLayout(colours: readonly KeyColour[]): KeyboardLayout {
  const halfBlack = BLACK_KEY_SPAN / 2;
  const lead = colours[0] === 'black' ? halfBlack : 0;
  const tail = colours[colours.length - 1] === 'black' ? halfBlack : 0;
  let whites = 0;
  const keys = colours.map((colour): KeyPlace => {
    if (colour === 'black') return { at: lead + whites - halfBlack, span: BLACK_KEY_SPAN };
    const at = lead + whites;
    whites += 1;
    return { at, span: WHITE_KEY_SPAN };
  });
  return { keys, total: lead + whites + tail };
}

function flash(pad: number): void {
  const node = document.querySelector(`[data-composer-pad="${pad}"]`);
  if (!node || node.closest('[data-keyboard="true"]')) return;
  node.animate(FLASH_FRAMES, { duration: FLASH_MS, easing: 'ease-out' });
}

const UNPITCHED_OCTAVE = 0;

function favouriteOctave(instrument: string, octave: number): number {
  return instrumentRow(instrument).kind === 'notes' ? octave : UNPITCHED_OCTAVE;
}

function markFavourite(pad: number): void {
  const ui = useComposerUi.getState();
  if (ui.instrument === FAVOURITES_INSTRUMENT) {
    removeFavouriteAt(pad);
    patchComposerUi({ favouritesFullNotice: false });
    return;
  }
  const music = useComposer.getState();
  const picked = music.tracks.find((one) => one.id === ui.selectedTrackId);
  const type = heardType(ui.instrument, picked, ui.types[ui.instrument]);
  const allNotes = heardAllNotes(
    ui.instrument,
    picked,
    ui.allNotes,
    showsKeyboard(ui.instrument, ui.fullScreen, ui.editing || ui.tutoring),
  );
  const chord = heardChords(ui.instrument, ui.chords);
  const result = toggleFavourite({
    instrument: ui.instrument,
    type,
    pad,
    octave: favouriteOctave(ui.instrument, ui.octave),
    ...(allNotes ? { allNotes: true as const } : {}),
    ...(chord ? { chord: true as const } : {}),
  });
  patchComposerUi({ favouritesFullNotice: result === 'full' });
}

function emptyFavourite(pad: number): boolean {
  const music = useComposer.getState();
  return soundOfPad({ instrument: FAVOURITES_INSTRUMENT, octave: 0, kit: music.favourites }, pad, music.customs) === null;
}

function press(pad: number, stampMs: number, holdKey: string): void {
  const ui = useComposerUi.getState();
  const onFavourites = ui.instrument === FAVOURITES_INSTRUMENT;
  if (onFavourites && emptyFavourite(pad)) return;
  if (ui.editing && !onFavourites) patchComposerUi({ editPad: pad });
  hitPad(pad, stampMs, holdKey);
  flash(pad);
  if (ui.favouriting) markFavourite(pad);
}

const lastDownAt = new Map<number, number>();

function pointerHold(pointerId: number): string {
  return `pointer:${pointerId}`;
}

function keyHold(pad: number): string {
  return `key:${pad}`;
}

type PointerPress = { readonly pad: number; readonly holdKey: string; readonly downX: number; cents: number };

const pointerPads = new Map<number, PointerPress>();

function bendCents(offsetPx: number): number {
  const beyondPx = Math.max(0, Math.abs(offsetPx) - BEND_DEAD_ZONE_PX);
  const cents = Math.min(MOST_BEND_CENTS, Math.round((beyondPx / BEND_SPAN_PX) * BEND_SPAN_CENTS));
  return offsetPx < 0 ? -cents : cents;
}

function onPointerBend(event: globalThis.PointerEvent): void {
  const press = pointerPads.get(event.pointerId);
  if (!press) return;
  const cents = bendCents(event.clientX - press.downX);
  if (cents === press.cents) return;
  press.cents = cents;
  bendPad(press.holdKey, cents);
}

function showPressed(pad: number, on: boolean): void {
  for (const node of document.querySelectorAll<HTMLElement>(`[data-composer-pad="${pad}"]`)) {
    if (on) node.dataset.pressed = 'true';
    else delete node.dataset.pressed;
  }
}

function liftEveryPad(): void {
  liftAllPads();
  pointerPads.clear();
  for (const node of document.querySelectorAll<HTMLElement>('[data-composer-pad][data-pressed]')) delete node.dataset.pressed;
}

function nearestPad(grid: Element, x: number, y: number): HTMLElement | null {
  let nearest: HTMLElement | null = null;
  let least = Infinity;
  for (const child of grid.children) {
    const { left, top, right, bottom } = child.getBoundingClientRect();
    const acrossPx = Math.max(left - x, 0, x - right);
    const downPx = Math.max(top - y, 0, y - bottom);
    const distance = acrossPx * acrossPx + downPx * downPx;
    if (distance >= least) continue;
    least = distance;
    nearest = child as HTMLElement;
  }
  return nearest;
}

function pressDown(target: HTMLElement, event: PointerEvent<HTMLDivElement>): void {
  const pad = Number(target.dataset.composerPad);
  event.preventDefault();
  const before = lastDownAt.get(pad);
  lastDownAt.set(pad, event.timeStamp);
  if (before !== undefined && event.timeStamp - before < REPEAT_GUARD_MS) return;
  const holdKey = pointerHold(event.pointerId);
  press(pad, event.timeStamp, holdKey);
  pointerPads.set(event.pointerId, { pad, holdKey, downX: event.clientX, cents: 0 });
  showPressed(pad, true);
  try {
    target.setPointerCapture(event.pointerId);
  } catch {
    return;
  }
}

function onPadDown(event: PointerEvent<HTMLDivElement>): void {
  pressDown(event.currentTarget, event);
}

function onGapDown(event: PointerEvent<HTMLDivElement>): void {
  if (event.target !== event.currentTarget) return;
  const pad = nearestPad(event.currentTarget, event.clientX, event.clientY);
  if (pad) pressDown(pad, event);
}
function endPointer(pointerId: number, stampMs: number): void {
  liftPad(pointerHold(pointerId), stampMs);
  const held = pointerPads.get(pointerId);
  if (held === undefined) return;
  pointerPads.delete(pointerId);
  showPressed(held.pad, false);
}

function onPadLift(event: PointerEvent<HTMLDivElement>): void {
  endPointer(event.pointerId, event.timeStamp);
}

function onPadUp(event: PointerEvent<HTMLDivElement>): void {
  onPadLift(event);
  sharedAudioContext();
}

const PAD_HANDLERS: PadHandlers = { onDown: onPadDown, onUp: onPadUp, onLift: onPadLift };

function usePadInput(): void {
  useEffect(() => {
    const onKey = (event: KeyboardEvent): void => {
      const pad = padKeyOf(event);
      if (pad < 0) return;
      event.preventDefault();
      if (event.repeat) return;
      press(pad, event.timeStamp, keyHold(pad));
      showPressed(pad, true);
    };
    const onKeyUp = (event: KeyboardEvent): void => {
      const pad = padKeyOf(event);
      if (pad < 0) return;
      liftPad(keyHold(pad), event.timeStamp);
      showPressed(pad, false);
    };
    const onHidden = (): void => {
      if (document.visibilityState === 'hidden') liftEveryPad();
    };
    window.addEventListener('keydown', onKey, true);
    window.addEventListener('keyup', onKeyUp, true);
    const onPointerEnd = (event: globalThis.PointerEvent): void => endPointer(event.pointerId, event.timeStamp);
    window.addEventListener('pointerup', onPointerEnd, true);
    window.addEventListener('pointercancel', onPointerEnd, true);
    window.addEventListener('pointermove', onPointerBend, true);
    window.addEventListener('blur', liftEveryPad);
    document.addEventListener('visibilitychange', onHidden);
    return () => {
      window.removeEventListener('keydown', onKey, true);
      window.removeEventListener('keyup', onKeyUp, true);
      window.removeEventListener('pointerup', onPointerEnd, true);
      window.removeEventListener('pointercancel', onPointerEnd, true);
      window.removeEventListener('pointermove', onPointerBend, true);
      window.removeEventListener('blur', liftEveryPad);
      document.removeEventListener('visibilitychange', onHidden);
      liftEveryPad();
    };
  }, []);
}

type MusicState = ReturnType<typeof useComposer.getState>;

type FavouriteFace = { readonly source: string; readonly name: string; readonly shade: string } | null;

function favouritePadFaces(
  favourites: FavouriteKit,
  customs: MusicState['customs'],
  samples: MusicState['samples'],
  root: number,
  minor: boolean,
): readonly FavouriteFace[] {
  return Array.from({ length: PADS_PER_INSTRUMENT }, (_, pad) => {
    const sound = soundOfPad({ instrument: FAVOURITES_INSTRUMENT, octave: 0, kit: favourites }, pad, customs);
    if (!sound) return null;
    const source = instrumentRow(sound.instrument, customs.find((one) => one.id === sound.instrument)?.name);
    const name =
      samples[sampleKey(sound.instrument, sound.pad)]?.name ??
      typePadNames(sound.instrument, sound.type)?.[sound.pad] ??
      (sound.chord
        ? padChordName(source, sound.pad, root, minor, sound.octave, sound.allNotes === true)
        : padLabel(source, sound.pad, root, minor, sound.octave, sound.allNotes === true));
    return {
      source: sound.instrument,
      name: source.kind === 'notes' ? `${source.name} ${name}` : name,
      shade: padShade(source, sound.pad),
    };
  });
}

function starredPads(
  favourites: FavouriteKit,
  instrument: string,
  type: string,
  octave: number,
  allNotes: boolean,
  chord: boolean,
): ReadonlySet<number> {
  const pads = new Set<number>();
  for (const slot of favourites) {
    if (slot && slot.instrument === instrument && slot.type === type && slot.octave === octave) {
      if ((slot.allNotes === true) === allNotes && (slot.chord === true) === chord) pads.add(slot.pad);
    }
  }
  return pads;
}

export default function ComposerPads(): JSX.Element {
  const instrument = useComposerUi((state) => state.instrument);
  const octave = useComposerUi((state) => state.octave);
  const editing = useComposerUi((state) => state.editing);
  const editPad = useComposerUi((state) => state.editPad);
  const key = useComposer((state) => state.key);
  const samples = useComposer((state) => state.samples);
  const customs = useComposer((state) => state.customs);
  const chosenType = useComposerUi((state) => state.types[instrument]);
  const selectedTrackId = useComposerUi((state) => state.selectedTrackId);
  const picked = useComposer((state) => state.tracks.find((one) => one.id === selectedTrackId));
  const favourites = useComposer((state) => state.favourites);
  const row = useMemo(() => instrumentRow(instrument, customs.find((one) => one.id === instrument)?.name), [instrument, customs]);
  const type = heardType(instrument, picked, chosenType);
  const typeNames = typePadNames(instrument, type);
  const uiAllNotes = useComposerUi((state) => state.allNotes);
  const uiChords = useComposerUi((state) => state.chords);
  const fullScreen = useComposerUi((state) => state.fullScreen);
  const tutoring = useComposerUi((state) => state.tutoring);
  const keyboard = showsKeyboard(instrument, fullScreen, editing || tutoring);
  const lessonPhase = useTutorial((state) => state.phase);
  const tutorialPicking = useTutorial((state) => state.picking);
  const inLesson = lessonPhase === 'listen' || lessonPhase === 'count' || lessonPhase === 'playing';
  const stripShown = !tutorialPicking && lessonPhase === 'idle';
  const allNotes = heardAllNotes(instrument, picked, uiAllNotes, keyboard);
  const chords = heardChords(instrument, uiChords);
  const padNames = useMemo(
    () =>
      Array.from({ length: PADS_PER_INSTRUMENT }, (_, pad) =>
        chords ? padChordName(row, pad, key.root, key.minor, octave, allNotes) : padLabel(row, pad, key.root, key.minor, octave, allNotes),
      ),
    [row, key.root, key.minor, octave, allNotes, chords],
  );
  const inKey = useMemo(
    () => Array.from({ length: PADS_PER_INSTRUMENT }, (_, pad) => padInKey(pad, key.minor, allNotes)),
    [key.minor, allNotes],
  );
  const nameOf = (pad: number): string => typeNames?.[pad] ?? padNames[pad];
  const padLabels = useComposerUi((state) => state.padLabels);
  const keyColours = useMemo(
    () =>
      row.keys
        ? Array.from(
            { length: PADS_PER_INSTRUMENT },
            (_, pad): KeyColour => (padOnWhiteKey(row, pad, key.root, key.minor, octave, allNotes) ? 'white' : 'black'),
          )
        : null,
    [row, key.root, key.minor, octave, allNotes],
  );
  const layout = useMemo(() => (keyboard && keyColours ? keyboardLayout(keyColours) : null), [keyboard, keyColours]);
  const keyStyle = (pad: number): CSSProperties => {
    const shade = { '--pad': padShade(row, pad) } as CSSProperties;
    if (!layout) return shade;
    return { ...shade, '--key-at': layout.keys[pad].at, '--key-span': layout.keys[pad].span } as CSSProperties;
  };
  const onFavourites = instrument === FAVOURITES_INSTRUMENT;
  const favouriteFaces = useMemo(
    () => (onFavourites ? favouritePadFaces(favourites, customs, samples, key.root, key.minor) : null),
    [onFavourites, favourites, customs, samples, key.root, key.minor],
  );
  const starred = useMemo(
    () => starredPads(favourites, instrument, type, favouriteOctave(instrument, octave), allNotes, chords),
    [favourites, instrument, type, octave, allNotes, chords],
  );
  const favouriting = useComposerUi((state) => state.favouriting);
  const phase = useComposerUi((state) => state.phase);
  const countLeft = useComposerUi((state) => state.countLeft);
  const star: PadStar = onFavourites ? 'none' : favouriting ? 'choosing' : 'corner';
  const faceOf = (pad: number): PadFace => {
    if (favouriteFaces) {
      const face = favouriteFaces[pad];
      return {
        name: face?.name ?? '',
        label: face ? face.name : `Empty favourite ${pad + 1}`,
        style: { '--pad': face ? face.shade : padShade(row, pad) } as CSSProperties,
        empty: !face,
        favourite: !!face,
        source: face?.source,
        disabled: !face,
      };
    }
    const sample = samples[sampleKey(instrument, pad)];
    const empty = row.kind === 'samples' && !sample;
    return {
      name: sample ? sample.name : empty ? 'Empty' : nameOf(pad),
      label: sample ? sample.name : nameOf(pad),
      style: keyStyle(pad),
      empty,
      favourite: starred.has(pad),
      picked: editing && pad === editPad,
      inKey: inKey[pad],
      keyColour: keyColours?.[pad],
    };
  };
  usePadInput();
  useEffect(() => {
    if (navigator.userActivation?.hasBeenActive) warmAudio();
    return wakeAudioOnTouch();
  }, []);

  useEffect(() => {
    void loadSamples(samples);
  }, [samples]);

  return (
    <div
      className={styles.overlay}
      data-testid="composer-pads"
      data-instrument={instrument}
      data-type={type}
      data-editing={editing ? 'true' : 'false'}
      data-all-notes={allNotes ? 'true' : 'false'}
      data-chords={chords ? 'true' : 'false'}
      data-labels={padLabels ? 'true' : 'false'}
      data-strip={stripShown ? 'true' : 'false'}
    >
      {stripShown && <ComposerStrip />}
      <div
        className={styles.grid}
        data-testid="composer-grid"
        data-keyboard={layout ? 'true' : 'false'}
        style={layout ? ({ '--key-total': layout.total } as CSSProperties) : undefined}
        onPointerDown={onGapDown}
      >
        {(layout ? PITCH_ORDER : DISPLAY_ORDER).map((pad) => (
          <ComposerPad key={pad} pad={pad} face={faceOf(pad)} star={star} handlers={PAD_HANDLERS}>
            {inLesson && !onFavourites && (
              <Suspense fallback={null}>
                <PadCues pad={pad} />
              </Suspense>
            )}
          </ComposerPad>
        ))}
      </div>
      {phase === 'count' && countLeft > 0 && !inLesson && (
        <p className={styles.countIn} role="status" data-testid="composer-count-big">
          <span className={styles.countHeading}>Starts in</span>
          <span className={styles.countNumber}>{countLeft}</span>
        </p>
      )}
      {onFavourites && !favouriting && phase === 'idle' && favouriteCount(favourites) === 0 && (
        <div className={styles.favouriteAdd} data-empty="true">
          <IconButton
            icon={IconPlus}
            label="Add favourite sounds"
            testId="composer-favourite-add"
            tooltip={false}
            hitPad
            onClick={pickFavourites}
          />
        </div>
      )}
      {editing && (
        <Suspense fallback={null}>
          <SamplerPanel instrument={instrument} pad={editPad} />
        </Suspense>
      )}
      {(tutorialPicking || lessonPhase !== 'idle') && (
        <Suspense fallback={null}>
          <ComposerTutorial padName={nameOf} />
        </Suspense>
      )}
    </div>
  );
}
