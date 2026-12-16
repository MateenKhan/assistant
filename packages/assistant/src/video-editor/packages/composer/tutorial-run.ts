import { audioReady, onPadLift, onPadPress, stopAllMusic } from './composer-engine';
import { BEATS_PER_BAR, beatMs, type ComposerTrack, MS_PER_SECOND, type MusicKey } from './composer-model';
import { renderMusic } from './composer-render';
import { addTrack, freshId, removeTrack, setMusicKey, useComposer } from './composer-store';
import { patchComposerUi, useComposerUi } from './composer-ui';
import { composerHost } from './host-port';
import {
  type ExpectedNote,
  type FeedbackKind,
  HIT_WINDOW_MS,
  holdScore,
  isMissed,
  type JudgedNote,
  lessonResult,
  matchPress,
  noteScore,
  percentOf,
  scoresHold,
  type TimingKind,
  timingKind,
  timingScore,
} from './tutorial-score';
import { partNotes, songLoopMs, type TutorialPart, type TutorialSong, tutorialSong } from './tutorial-songs';
import { IDLE_LESSON, type LessonRef, lessonKey, registerLessonStop, saveBest, useTutorial } from './tutorial-store';
import { type KeptTake, keepPress, type TakePress, takeTrack, uneditedTakeId } from './tutorial-take';

export { TUTORIAL_SONGS } from './tutorial-songs';
export { type LessonRef, openTutorial, type PadFeedback, type TutorialPhase, useTutorial } from './tutorial-store';

export const LESSON_ROUNDS = 2;
export const COUNT_IN_BEATS = BEATS_PER_BAR;
const LISTEN_ROUNDS = 1;
const END_AFTER_MS = 500;
const NOTICE_MS = 2000;
const NOTICES_SHOWN = 3;
const START_DELAY_S = 0.15;
const CLICK_HZ = 1650;
const ACCENT_HZ = 2200;
const CLICK_LEVEL = 0.22;
const CLICK_DECAY_S = 0.02;
const CLICK_LENGTH_DECAYS = 8;
const PENDING = 0;
const PRESSED = 1;
const FINAL = 2;

type Saved = {
  readonly ui: {
    readonly shown: boolean;
    readonly instrument: string;
    readonly octave: number;
    readonly chords: boolean;
    readonly allNotes: boolean;
    readonly selectedTrackId: string | null;
    readonly editing: boolean;
    readonly favouriting: boolean;
  };
  readonly key: MusicKey;
};

type Hold = {
  readonly index: number;
  readonly pressPerfMs: number;
  readonly timing: number;
  readonly kind: TimingKind;
  readonly errorMs: number;
};

type Run = {
  readonly expected: readonly ExpectedNote[];
  readonly settled: Uint8Array;
  readonly judgements: (JudgedNote | null)[];
  readonly holds: Map<string, Hold>;
  readonly sources: AudioScheduledSourceNode[];
  readonly endPerfMs: number;
  readonly firstPerfMs: number;
  readonly beatMs: number;
  readonly listening: boolean;
  from: number;
  wrong: number;
  stops: (() => void)[];
  take?: { readonly presses: TakePress[]; readonly holds: Map<string, TakePress> };
};

type Lesson = { readonly song: TutorialSong; readonly part: TutorialPart };

let saved: Saved | null = null;
let run: Run | null = null;
let frame = 0;
let seq = 0;
let token = 0;
let keptTake: KeptTake | null = null;
const noticeTimers = new Set<number>();

function lessonParts(lesson: LessonRef | null): Lesson | null {
  const song = lesson ? tutorialSong(lesson.songId) : null;
  const part = lesson ? song?.parts[lesson.partIndex] : undefined;
  return song && part ? { song, part } : null;
}

export function lessonLengthMs(songId: string): number {
  const song = tutorialSong(songId);
  return song ? COUNT_IN_BEATS * beatMs(song.bpm) + LESSON_ROUNDS * songLoopMs(song) : 0;
}

function saveSettings(): void {
  if (saved) return;
  const ui = useComposerUi.getState();
  saved = {
    ui: {
      shown: ui.shown,
      instrument: ui.instrument,
      octave: ui.octave,
      chords: ui.chords,
      allNotes: ui.allNotes,
      selectedTrackId: ui.selectedTrackId,
      editing: ui.editing,
      favouriting: ui.favouriting,
    },
    key: useComposer.getState().key,
  };
}

function restoreSettings(): void {
  patchComposerUi({ tutoring: false });
  if (!saved) return;
  patchComposerUi(saved.ui);
  if (useComposer.getState().key !== saved.key) setMusicKey(saved.key);
  saved = null;
}

function quietEverything(): void {
  const transport = composerHost().transport;
  if (transport?.now().playing) transport.pause();
  const ui = useComposerUi.getState();
  if (ui.phase !== 'idle' || ui.jamming) stopAllMusic();
}

function setUpPads({ song, part }: Lesson): void {
  patchComposerUi({
    shown: true,
    instrument: part.instrument,
    octave: 0,
    chords: part.chords,
    allNotes: false,
    selectedTrackId: null,
    editing: false,
    favouriting: false,
    tutoring: true,
  });
  const key = useComposer.getState().key;
  if (key.root !== song.key.root || key.minor !== song.key.minor) setMusicKey(song.key);
}

function partTrack(song: TutorialSong, part: TutorialPart): ComposerTrack {
  const loopMs = songLoopMs(song);
  return {
    id: `tutorial-${song.id}-listen`,
    instrument: part.instrument,
    name: part.name,
    bpm: song.bpm,
    octave: 0,
    loopMs,
    startMs: 0,
    lengthMs: LISTEN_ROUNDS * loopMs,
    volume: part.volume,
    muted: false,
    solo: false,
    notes: partNotes(song, part),
  };
}

async function renderPart({ song, part }: Lesson): Promise<AudioBuffer | null> {
  try {
    return await renderMusic({ ...useComposer.getState(), key: song.key, tracks: [partTrack(song, part)] });
  } catch {
    return null;
  }
}

function outputLatencyMs(context: AudioContext): number {
  return (context.outputLatency || context.baseLatency || 0) * MS_PER_SECOND;
}

function perfAtAudio(context: AudioContext, atS: number): number {
  return performance.now() + (atS - context.currentTime) * MS_PER_SECOND + outputLatencyMs(context);
}

function click(context: AudioContext, at: number, accent: boolean): AudioScheduledSourceNode {
  const oscillator = context.createOscillator();
  oscillator.frequency.value = accent ? ACCENT_HZ : CLICK_HZ;
  const gain = context.createGain();
  gain.gain.setValueAtTime(CLICK_LEVEL, at);
  gain.gain.setTargetAtTime(0, at, CLICK_DECAY_S);
  oscillator.connect(gain).connect(context.destination);
  oscillator.start(at);
  oscillator.stop(at + CLICK_DECAY_S * CLICK_LENGTH_DECAYS);
  return oscillator;
}

function expectedNotes(song: TutorialSong, part: TutorialPart, startPerfMs: number, rounds: number): ExpectedNote[] {
  const loopMs = songLoopMs(song);
  const notes = partNotes(song, part);
  const expected: ExpectedNote[] = [];
  for (let round = 0; round < rounds; round += 1)
    for (const note of notes) {
      const atPerfMs = startPerfMs + round * loopMs + note.atMs;
      const index = expected.length;
      const base: ExpectedNote = { index, pad: note.pad, atPerfMs };
      const withHold = note.holdMs === undefined ? base : { ...base, holdMs: note.holdMs };
      expected.push(note.chord ? { ...withHold, chord: true } : withHold);
    }
  return expected;
}

function lastEndPerfMs(expected: readonly ExpectedNote[], fromPerfMs: number): number {
  return expected.reduce((end, note) => Math.max(end, note.atPerfMs + (note.holdMs ?? 0)), fromPerfMs);
}

function show(pad: number, kind: FeedbackKind, errorMs: number | null, percent: number): void {
  seq += 1;
  const feedback = { ...useTutorial.getState().feedback, [pad]: { seq, kind, errorMs, percent } };
  useTutorial.setState({ feedback });
}

function dropNotice(noticeSeq: number): void {
  useTutorial.setState({ notices: useTutorial.getState().notices.filter((one) => one.seq !== noticeSeq) });
}

function notice(pad: number, kind: FeedbackKind, errorMs: number | null): void {
  seq += 1;
  const entry = { seq, pad, kind, errorMs };
  const state = useTutorial.getState();
  const streak = kind === 'missed' || kind === 'wrong' ? 0 : state.streak + 1;
  useTutorial.setState({ notices: [entry, ...state.notices].slice(0, NOTICES_SHOWN), streak });
  const timer = window.setTimeout(() => {
    noticeTimers.delete(timer);
    dropNotice(entry.seq);
  }, NOTICE_MS);
  noticeTimers.add(timer);
}

function clearNotices(): void {
  for (const timer of noticeTimers) window.clearTimeout(timer);
  noticeTimers.clear();
}

function settle(current: Run, judged: JudgedNote): void {
  current.settled[judged.index] = FINAL;
  current.judgements[judged.index] = judged;
  const state = useTutorial.getState();
  useTutorial.setState({ judged: state.judged + 1, scoreSum: state.scoreSum + judged.score });
}

function finishHold(current: Run, holdKey: string, hold: Hold, perfMs: number): void {
  current.holds.delete(holdKey);
  const wanted = current.expected[hold.index].holdMs ?? 0;
  const score = noteScore(hold.timing, holdScore(perfMs - hold.pressPerfMs, wanted));
  settle(current, { index: hold.index, kind: hold.kind, errorMs: hold.errorMs, score });
  show(current.expected[hold.index].pad, hold.kind, hold.errorMs, percentOf(score));
}

function press(pad: number, perfMs: number, holdKey: string | undefined): void {
  const current = run;
  if (!current || current.listening || useTutorial.getState().phase === 'done') return;
  if (current.take && perfMs >= current.firstPerfMs) {
    const kept = keepPress(current.take.presses, pad, perfMs);
    if (holdKey !== undefined) current.take.holds.set(holdKey, kept);
  }
  const index = matchPress(current.expected, current.settled, current.from, pad, perfMs);
  if (index < 0) {
    if (perfMs < current.firstPerfMs) return;
    current.wrong += 1;
    useTutorial.setState({ wrong: current.wrong });
    show(pad, 'wrong', null, 0);
    notice(pad, 'wrong', null);
    return;
  }
  const note = current.expected[index];
  const errorMs = perfMs - note.atPerfMs;
  const timing = timingScore(errorMs);
  const kind = timingKind(errorMs);
  notice(pad, kind, errorMs);
  if (!scoresHold(note.holdMs)) {
    settle(current, { index, kind, errorMs, score: timing });
    show(pad, kind, errorMs, percentOf(timing));
    return;
  }
  current.settled[index] = PRESSED;
  const hold: Hold = { index, pressPerfMs: perfMs, timing, kind, errorMs };
  show(pad, kind, errorMs, percentOf(timing));
  if (holdKey === undefined) finishHold(current, '', hold, perfMs);
  else current.holds.set(holdKey, hold);
}

function lift(holdKey: string, perfMs: number): void {
  const current = run;
  const kept = current?.take?.holds.get(holdKey);
  if (current?.take && kept) {
    kept.liftPerfMs = perfMs;
    current.take.holds.delete(holdKey);
  }
  const hold = current?.holds.get(holdKey);
  if (current && hold) finishHold(current, holdKey, hold, perfMs);
}

function countDown(nowPerfMs: number, current: Run): void {
  const state = useTutorial.getState();
  if (state.phase !== 'count') return;
  if (nowPerfMs >= state.startPerfMs) {
    useTutorial.setState({ phase: 'playing', countLeft: 0 });
    return;
  }
  const left = Math.min(COUNT_IN_BEATS, Math.ceil((state.startPerfMs - nowPerfMs) / current.beatMs));
  if (left !== state.countLeft) useTutorial.setState({ countLeft: left });
}

function step(nowPerfMs: number, current: Run): void {
  if (current.listening) {
    if (nowPerfMs >= current.endPerfMs) yourTurn();
    return;
  }
  countDown(nowPerfMs, current);
  const { expected, settled } = current;
  while (current.from < expected.length && isMissed(expected[current.from], nowPerfMs)) {
    const note = expected[current.from];
    if (settled[current.from] === PENDING) {
      settle(current, { index: note.index, kind: 'missed', errorMs: null, score: 0 });
      show(note.pad, 'missed', null, 0);
      notice(note.pad, 'missed', null);
    }
    current.from += 1;
  }
  for (const [holdKey, hold] of current.holds) {
    const wanted = expected[hold.index].holdMs ?? 0;
    if (nowPerfMs - hold.pressPerfMs >= wanted) finishHold(current, holdKey, hold, nowPerfMs);
  }
  if (nowPerfMs >= current.endPerfMs) finish(current, nowPerfMs);
}

function loop(nowPerfMs: number): void {
  frame = 0;
  const current = run;
  if (!current) return;
  step(nowPerfMs, current);
  if (run === current) frame = requestAnimationFrame(loop);
}

function finish(current: Run, nowPerfMs: number): void {
  for (const [holdKey, hold] of current.holds) finishHold(current, holdKey, hold, nowPerfMs);
  const judgements = current.judgements.map((judged, index): JudgedNote => judged ?? { index, kind: 'missed', errorMs: null, score: 0 });
  teardown(current);
  const result = lessonResult(judgements, current.wrong);
  const lesson = useTutorial.getState().lesson;
  const newBest = lesson ? saveBest(lesson, result.percent) : false;
  useTutorial.setState({ phase: 'done', countLeft: 0, result, newBest });
  restoreSettings();
  const found = lessonParts(lesson);
  if (!current.take || !found || !lesson || !composerHost().mayKeepMusic()) return;
  for (const kept of current.take.holds.values()) kept.liftPerfMs = nowPerfMs;
  const { song, part } = found;
  const track = takeTrack(current.take.presses, useTutorial.getState().startPerfMs, {
    id: freshId('music'),
    name: `${song.name}: ${part.name}, my take`,
    instrument: part.instrument,
    bpm: song.bpm,
    chords: part.chords,
    roundMs: songLoopMs(song),
    rounds: LESSON_ROUNDS,
    lessonNotes: partNotes(song, part),
  });
  addTrack(track);
  if (useComposer.getState().tracks.length === 1) setMusicKey(song.key);
  keptTake = { lesson: lessonKey(lesson.songId, lesson.partIndex), track };
  patchComposerUi({ selectedTrackId: track.id, fullScreen: false });
}

function teardown(current: Run): void {
  if (frame !== 0) cancelAnimationFrame(frame);
  frame = 0;
  for (const stop of current.stops) stop();
  current.stops = [];
  for (const source of current.sources)
    try {
      source.stop();
    } catch {
      continue;
    }
  if (run === current) run = null;
}

function newRun(
  startPerfMs: number,
  expected: readonly ExpectedNote[],
  sources: AudioScheduledSourceNode[],
  beat: number,
  listening: boolean,
): Run {
  return {
    expected,
    settled: new Uint8Array(expected.length),
    judgements: expected.map(() => null),
    holds: new Map(),
    sources,
    endPerfMs: lastEndPerfMs(expected, startPerfMs) + END_AFTER_MS,
    firstPerfMs: startPerfMs - HIT_WINDOW_MS,
    beatMs: beat,
    listening,
    from: 0,
    wrong: 0,
    stops: listening ? [] : [onPadPress(press), onPadLift(lift)],
  };
}

function beginListen({ song, part }: Lesson, sound: AudioBuffer | null): void {
  const context = audioReady();
  const beat = beatMs(song.bpm);
  const startAt = context.currentTime + START_DELAY_S + beat / MS_PER_SECOND;
  const startPerfMs = perfAtAudio(context, startAt);
  const expected = expectedNotes(song, part, startPerfMs, LISTEN_ROUNDS);
  const sources: AudioScheduledSourceNode[] = [];
  if (sound) {
    const source = context.createBufferSource();
    source.buffer = sound;
    source.connect(context.destination);
    source.start(startAt);
    sources.push(source);
  }
  run = newRun(startPerfMs, expected, sources, beat, true);
  useTutorial.setState({ phase: 'listen', countLeft: 0, startPerfMs, expected });
  frame = requestAnimationFrame(loop);
}

function beginTurn({ song, part }: Lesson): void {
  clearNotices();
  const lesson = useTutorial.getState().lesson;
  const earlier = lesson ? uneditedTakeId(useComposer.getState().tracks, keptTake, lessonKey(lesson.songId, lesson.partIndex)) : null;
  if (earlier) removeTrack(earlier);
  const context = audioReady();
  const beat = beatMs(song.bpm);
  const beatS = beat / MS_PER_SECOND;
  const clickFrom = context.currentTime + START_DELAY_S;
  const startAt = clickFrom + COUNT_IN_BEATS * beatS;
  const startPerfMs = perfAtAudio(context, startAt);
  const expected = expectedNotes(song, part, startPerfMs, LESSON_ROUNDS);
  const beats = COUNT_IN_BEATS + Math.round((LESSON_ROUNDS * songLoopMs(song)) / beat);
  const sources: AudioScheduledSourceNode[] = [];
  for (let index = 0; index < beats; index += 1) sources.push(click(context, clickFrom + index * beatS, index % BEATS_PER_BAR === 0));
  run = newRun(startPerfMs, expected, sources, beat, false);
  run.take = { presses: [], holds: new Map() };
  useTutorial.setState({
    phase: 'count',
    countLeft: COUNT_IN_BEATS,
    startPerfMs,
    expected,
    feedback: {},
    judged: 0,
    scoreSum: 0,
    wrong: 0,
    streak: 0,
    notices: [],
    result: null,
    newBest: false,
  });
  frame = requestAnimationFrame(loop);
}

function prepare(lesson: LessonRef): Lesson | null {
  const found = lessonParts(lesson);
  if (!found) return null;
  token += 1;
  if (run) teardown(run);
  clearNotices();
  quietEverything();
  saveSettings();
  setUpPads(found);
  audioReady();
  return found;
}

export function startLesson(songId: string, partIndex: number): void {
  const lesson: LessonRef = { songId, partIndex };
  const found = prepare(lesson);
  if (!found) return;
  const mine = token;
  useTutorial.setState({ ...IDLE_LESSON, lesson, phase: 'listen' });
  void renderPart(found).then((sound) => {
    if (mine === token) beginListen(found, sound);
  });
}

function yourTurn(): void {
  const found = lessonParts(useTutorial.getState().lesson);
  if (!found) return;
  token += 1;
  if (run) teardown(run);
  beginTurn(found);
}

export function skipListen(): void {
  if (useTutorial.getState().phase === 'listen') yourTurn();
}

export function stopLesson(): void {
  token += 1;
  if (run) teardown(run);
  clearNotices();
  restoreSettings();
  useTutorial.setState({ ...IDLE_LESSON });
}

registerLessonStop(stopLesson);

export function retryLesson(): void {
  const lesson = useTutorial.getState().lesson;
  const found = lesson ? prepare(lesson) : null;
  if (!lesson || !found) return;
  useTutorial.setState({ ...IDLE_LESSON, lesson });
  beginTurn(found);
}

export function listenAgain(): void {
  const lesson = useTutorial.getState().lesson;
  if (lesson) startLesson(lesson.songId, lesson.partIndex);
}

export function nextLesson(): LessonRef | null {
  const lesson = useTutorial.getState().lesson;
  const song = lesson ? tutorialSong(lesson.songId) : null;
  if (!lesson || !song || lesson.partIndex + 1 >= song.parts.length) return null;
  startLesson(lesson.songId, lesson.partIndex + 1);
  return { songId: lesson.songId, partIndex: lesson.partIndex + 1 };
}

export function closeTutorial(): void {
  stopLesson();
  useTutorial.setState({ picking: false });
}
