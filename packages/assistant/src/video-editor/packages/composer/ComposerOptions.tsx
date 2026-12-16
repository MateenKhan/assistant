import { type ChangeEvent, type CSSProperties, useEffect, useRef, useState } from 'react';
import { IconButton } from '../../components/IconButton';
import { IconChevronDown, IconChevronUp, IconDocument, IconDownload } from '../../components/EditorIcons';
import { SuggestPicker } from '../../ui/SuggestPicker';
import { sharedAudioContext } from './audio-unlock';
import styles from './composer.module.css';
import { type ComposerTrack, MAX_OCTAVE_SHIFT, MS_PER_SECOND } from './composer-model';
import { musicWav } from './composer-render';
import { clearSelectedTrack } from './composer-selection';
import { addTempo, changeTrack, removeTrack, setMusicKey, useComposer } from './composer-store';
import {
  bringPadsToFront,
  patchComposerUi,
  setAllNotes,
  setChords,
  setEditing,
  setInstrumentType,
  showPads,
  useComposerUi,
} from './composer-ui';
import { composerHost, type ToolGridClasses } from './host-port';
import { useComposerHost } from './host-scope';
import {
  IconAllNotes,
  IconChords,
  IconLabels,
  IconMinorKey,
  IconMuted,
  IconOpenFile,
  IconPencil,
  IconRemoveClip,
  IconSnapGrid,
  IconSolo,
  IconTutorial,
  instrumentIcon,
} from './InstrumentIcons';
import { heardType, typeRows } from './instrument-types';
import {
  FAVOURITES_INSTRUMENT,
  familyColour,
  heardAllNotes,
  INSTRUMENTS,
  instrumentRow,
  KEY_ROOTS,
  keyName,
  leastOctave,
  showsKeyboard,
} from './instruments';
import { MUSIC_FILE_EXTENSION, MUSIC_FILE_NAME, musicFileBlob, openMusicText } from './music-file';
import { ClickToggle, CountInToggle, FavouriteToggle, TapTempoButton, TempoField, unlessLessonStops, useHeardTempo } from './QuickControls';
import { pressTutorial, stopRunningLesson, useTutorial } from './tutorial-store';
import { typeIcon } from './TypeIcons';

const ADD_TEMPO = 'add';
const SETTING_GRID_LOOK = {
  '--tools-per-row': 5,
  '--tools-cell-most': '20%',
} as CSSProperties;
const INSTRUMENT_GRID_LOOK = {
  '--tools-per-row': 4,
  '--tools-cell-most': '25%',
} as CSSProperties;

function TempoControls({ testId }: Readonly<{ testId: string }>): JSX.Element {
  const tempos = useComposer((state) => state.tempos);
  const tempo = useHeardTempo();
  const bpm = tempo.bpm;
  const match = tempos.find((preset) => preset.bpm === bpm);
  const options = [
    ...tempos.map((preset) => ({
      value: preset.id,
      label: `${preset.name}`,
      hint: `${preset.bpm} bpm`,
    })),
    { value: ADD_TEMPO, label: `Keep ${bpm} bpm as a tempo` },
  ];
  return (
    <div className={styles.tempoRow}>
      <TempoField testId={testId} tempo={tempo} />
      <TapTempoButton testId={`${testId}-tap`} tempo={tempo} />
      <SuggestPicker
        label="Saved tempos"
        compact
        options={options}
        value={match?.id ?? ''}
        emptyLabel="Saved tempos"
        testId={`${testId}-preset`}
        onChange={(value: string) => {
          if (value === ADD_TEMPO) addTempo(bpm);
          const preset = tempos.find((one) => one.id === value);
          if (preset) tempo.setTempo(preset.bpm);
        }}
      />
    </div>
  );
}

function TrackRow({ track, picked }: Readonly<{ track: ComposerTrack; picked: boolean }>): JSX.Element {
  const customs = useComposer((state) => state.customs);
  const row = instrumentRow(track.instrument, customs.find((one) => one.id === track.instrument)?.name);
  const Icon = instrumentIcon(track.instrument);
  const TrackSoundPanel = useComposerHost().TrackSoundPanel;
  const pick = (): void => {
    sharedAudioContext();
    if (stopRunningLesson()) return;
    patchComposerUi({
      selectedTrackId: track.id,
      octave: track.octave,
      tempo: track.bpm,
    });
    showPads(track.instrument);
  };
  return (
    <li
      className={styles.trackRow}
      data-picked={picked ? 'true' : 'false'}
      data-testid={`composer-track-${track.id}`}
      style={{ '--family': familyColour(row) } as CSSProperties}
    >
      <button
        type="button"
        className={styles.trackName}
        aria-label={`Pick ${track.name}`}
        data-testid={`composer-track-pick-${track.id}`}
        onClick={pick}
      >
        <Icon size={16} />
        <span>{track.name}</span>
        <span className={styles.dim}>{`${(track.loopMs / MS_PER_SECOND).toFixed(1)} s loop, ${track.notes.length} notes`}</span>
      </button>
      <div className={styles.trackControls}>
        <IconButton
          icon={IconMuted}
          label={track.muted ? 'Unmute' : 'Mute'}
          testId={`composer-track-mute-${track.id}`}
          pressed={track.muted}
          tooltip={false}
          onClick={() => changeTrack(track.id, (one) => ({ ...one, muted: !one.muted }))}
        />
        <IconButton
          icon={IconSolo}
          label={track.solo ? 'Stop playing alone' : 'Play this track alone'}
          testId={`composer-track-solo-${track.id}`}
          pressed={track.solo}
          tooltip={false}
          onClick={() => changeTrack(track.id, (one) => ({ ...one, solo: !one.solo }))}
        />

        <IconButton
          icon={IconRemoveClip}
          label={`Delete ${track.name}`}
          testId={`composer-track-delete-${track.id}`}
          tone="danger"
          tooltip={false}
          onClick={() => removeTrack(track.id)}
        />
      </div>
      {picked && <TempoControls testId="composer-track-tempo" />}
      {picked && TrackSoundPanel && (
        <div className={styles.trackSound} data-testid={`composer-track-sound-${track.id}`}>
          <TrackSoundPanel track={track} />
        </div>
      )}
    </li>
  );
}

function keyOptions(): { value: string; label: string }[] {
  return KEY_ROOTS.flatMap((root) => [
    { value: `${root}:major`, label: `${keyName(root)} major` },
    { value: `${root}:minor`, label: `${keyName(root)} minor` },
  ]);
}

const KEY_OPTIONS = keyOptions();

function toolGrid(): ToolGridClasses {
  return composerHost().toolGrid ?? { tools: styles.toolGrid, row: styles.toolRow };
}

export default function ComposerOptions(): JSX.Element {
  const shown = useComposerUi((state) => state.shown);
  const instrument = useComposerUi((state) => state.instrument);
  const selectedTrackId = useComposerUi((state) => state.selectedTrackId);
  const snap = useComposerUi((state) => state.snap);
  const octave = useComposerUi((state) => state.octave);
  const editing = useComposerUi((state) => state.editing);
  const tracks = useComposer((state) => state.tracks);
  const customs = useComposer((state) => state.customs);
  const key = useComposer((state) => state.key);
  const types = useComposerUi((state) => state.types);
  const uiAllNotes = useComposerUi((state) => state.allNotes);
  const fullScreen = useComposerUi((state) => state.fullScreen);
  const chords = useComposerUi((state) => state.chords);
  const padLabels = useComposerUi((state) => state.padLabels);
  const picked = tracks.find((track) => track.id === selectedTrackId) ?? null;
  const current = instrumentRow(instrument, customs.find((one) => one.id === instrument)?.name);
  const melodic = current.kind === 'notes';
  const typeChoices = typeRows(instrument);
  const type = heardType(instrument, picked, types[instrument]);
  const pickType = (id: string): void => {
    sharedAudioContext();
    setInstrumentType(instrument, id);
    if (picked && picked.instrument === instrument) changeTrack(picked.id, (track) => ({ ...track, type: id }));
    void import('./composer-engine').then((engine) => engine.previewPadAt(instrument, 0, octave));
  };
  const shiftOctave = (step: number): void => {
    const next = octave + step;
    patchComposerUi({ octave: next });
    if (picked && picked.instrument === instrument) changeTrack(picked.id, (track) => ({ ...track, octave: next }));
  };
  const tutoring = useComposerUi((state) => state.tutoring);
  const tutorialOpen = useTutorial((state) => state.picking || state.phase !== 'idle');
  const allNotes = heardAllNotes(instrument, picked, uiAllNotes, showsKeyboard(instrument, fullScreen, editing || tutoring));
  const toggleAllNotes = (): void => {
    const next = !allNotes;
    setAllNotes(next);
    if (picked && picked.instrument === instrument && (picked.allNotes === true) !== next) clearSelectedTrack();
  };
  const toggleEditing = (): void => {
    if (!shown) showPads(instrument);
    setEditing(!editing || !shown);
  };
  const onFavourites = instrument === FAVOURITES_INSTRUMENT;
  useEffect(() => {
    void import('./composer-engine');
  }, []);
  const instruments = [instrumentRow(FAVOURITES_INSTRUMENT), ...INSTRUMENTS, ...customs.map((one) => instrumentRow(one.id, one.name))];
  const save = async (): Promise<void> => {
    const blob = await musicWav();
    if (blob) composerHost().download(blob, 'composed-music.wav');
  };
  const fileInput = useRef<HTMLInputElement>(null);
  const FileRowSlot = composerHost().FileRowSlot;
  const [fileNotice, setFileNotice] = useState<string | null>(null);
  const saveFile = (): void => {
    const blob = musicFileBlob();
    if (blob) composerHost().download(blob, MUSIC_FILE_NAME);
  };
  const openFile = async (event: ChangeEvent<HTMLInputElement>): Promise<void> => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    const problem = openMusicText(await file.text());
    if (problem === null) clearSelectedTrack();
    setFileNotice(problem);
  };
  return (
    <div className={styles.options} data-testid="composer-options">
      <div className={`${toolGrid().tools} ${styles.instruments}`} style={INSTRUMENT_GRID_LOOK} data-testid="composer-instruments">
        <div className={toolGrid().row} role="toolbar" aria-label="Instruments">
          {instruments.map((row) => {
            const Icon = instrumentIcon(row.id);

            const colour = familyColour(row);
            return (
              <IconButton
                key={row.id}
                icon={(props) => <Icon {...props} style={{ color: colour }} />}
                label={`Play ${row.name} on pads`}
                caption={row.caption}
                testId={`composer-instrument-${row.id}`}
                pressed={shown && instrument === row.id}
                tooltip={false}
                onClick={() => {
                  sharedAudioContext();
                  if (stopRunningLesson()) return;
                  if (picked && picked.instrument !== row.id) patchComposerUi({ selectedTrackId: null });
                  showPads(row.id);
                }}
              />
            );
          })}
        </div>
      </div>
      {typeChoices.length > 0 && (
        <div className={`${toolGrid().tools} ${styles.instruments}`} style={INSTRUMENT_GRID_LOOK} data-testid="composer-types">
          <div className={toolGrid().row} role="toolbar" aria-label={`Sound of the ${current.name}`}>
            {typeChoices.map((choice) => {
              const Icon = typeIcon(instrument, choice.id);
              const colour = familyColour(current);
              return (
                <IconButton
                  key={choice.id}
                  icon={(props) => <Icon {...props} style={{ color: colour }} />}
                  label={`Play the pads as ${choice.name}`}
                  caption={choice.caption}
                  testId={`composer-type-${choice.id}`}
                  pressed={type === choice.id}
                  tooltip={false}
                  onClick={() => pickType(choice.id)}
                />
              );
            })}
          </div>
        </div>
      )}
      {melodic && (
        <div className={styles.settings}>
          <SuggestPicker
            label="Key"
            compact
            options={KEY_OPTIONS}
            value={`${key.root}:${key.minor ? 'minor' : 'major'}`}
            testId="composer-key"
            onChange={(value: string) => {
              if (stopRunningLesson()) return;
              const [root, scale] = value.split(':');
              setMusicKey({ root: Number(root), minor: scale === 'minor' });
            }}
          />
        </div>
      )}
      <div className={toolGrid().tools} style={SETTING_GRID_LOOK}>
        <div className={toolGrid().row} role="toolbar" aria-label="Recording settings">
          {melodic && (
            <IconButton
              icon={IconMinorKey}
              label="Minor key"
              caption="Minor"
              testId="composer-minor"
              pressed={key.minor}
              tooltip={false}
              onClick={unlessLessonStops(() => setMusicKey({ ...key, minor: !key.minor }))}
            />
          )}
          <IconButton
            icon={IconAllNotes}
            label="All notes: the pads show every note in order, not only the notes of the key"
            caption="All notes"
            testId="composer-all-notes"
            pressed={allNotes}
            disabled={!melodic}
            tooltip={false}
            onClick={unlessLessonStops(toggleAllNotes)}
          />
          <IconButton
            icon={IconChords}
            label="Chords: each pad plays a three-note chord"
            caption="Chords"
            testId="composer-chords"
            pressed={chords && melodic}
            disabled={!melodic}
            tooltip={false}
            onClick={unlessLessonStops(() => setChords(!chords))}
          />
          <IconButton
            icon={IconLabels}
            label="Labels: show or hide the names on the pads"
            caption="Labels"
            testId="composer-labels"
            pressed={padLabels}
            tooltip={false}
            onClick={() => patchComposerUi({ padLabels: !padLabels })}
          />
          <IconButton
            icon={IconSnapGrid}
            label="Snap taps to the beat"
            caption="Snap"
            testId="composer-snap"
            pressed={snap}
            tooltip={false}
            onClick={() => patchComposerUi({ snap: !snap })}
          />
          <ClickToggle testId="composer-click" captioned />
          <CountInToggle testId="composer-count-in" captioned />
          <IconButton
            icon={IconTutorial}
            label="Tutorial: pick a song and play along on the pads"
            caption="Tutorial"
            testId="composer-tutorial"
            pressed={tutorialOpen}
            tooltip={false}
            onClick={() => {
              sharedAudioContext();
              if (!shown && !tutorialOpen) showPads(instrument);
              if (!tutorialOpen) bringPadsToFront();
              pressTutorial();
            }}
          />
          {melodic && (
            <IconButton
              icon={IconChevronDown}
              label="Play the pads an octave lower"
              caption={`Octave ${octave > 0 ? '+' : ''}${octave}`}
              testId="composer-octave-down"
              disabled={octave <= leastOctave(instrument)}
              tooltip={false}
              onClick={unlessLessonStops(() => shiftOctave(-1))}
            />
          )}
          {melodic && (
            <IconButton
              icon={IconChevronUp}
              label="Play the pads an octave higher"
              caption="Higher"
              testId="composer-octave-up"
              disabled={octave >= MAX_OCTAVE_SHIFT}
              tooltip={false}
              onClick={unlessLessonStops(() => shiftOctave(1))}
            />
          )}
          <IconButton
            icon={IconPencil}
            label="Edit pads: put your own sounds on them"
            caption="My sounds"
            testId="composer-edit"
            pressed={editing && shown}
            disabled={onFavourites}
            tooltip={false}
            onClick={unlessLessonStops(toggleEditing)}
          />
          <FavouriteToggle testId="composer-favourite-pick" captioned />
          <IconButton
            icon={IconDownload}
            label="Download the music as a WAV file"
            caption="WAV"
            testId="composer-download"
            disabled={tracks.length === 0}
            tooltip={false}
            onClick={() => void save()}
          />
          {composerHost().musicFiles && (
            <>
              <IconButton
                icon={IconDocument}
                label="Save the music as a Zelva file you can open again"
                caption=".zelva"
                testId="composer-file-save"
                disabled={tracks.length === 0}
                tooltip={false}
                onClick={saveFile}
              />
              <IconButton
                icon={IconOpenFile}
                label="Open a Zelva music file: it replaces the music here"
                caption="Open"
                testId="composer-file-open"
                tooltip={false}
                onClick={() => fileInput.current?.click()}
              />
              <input
                ref={fileInput}
                type="file"
                accept={MUSIC_FILE_EXTENSION}
                hidden
                data-testid="composer-file-input"
                onChange={(event) => void openFile(event)}
              />
            </>
          )}
          {FileRowSlot && <FileRowSlot />}
        </div>
      </div>
      {fileNotice && (
        <p className={styles.dim} role="status" data-testid="composer-file-notice">
          {fileNotice}
        </p>
      )}
      {!picked && <TempoControls testId="composer-next-tempo" />}
      <ul className={styles.tracks} data-testid="composer-tracks">
        {tracks.map((track) => (
          <TrackRow key={track.id} track={track} picked={track.id === selectedTrackId} />
        ))}
      </ul>
      {tracks.length === 0 && (
        <p className={styles.dim}>Pick an instrument, press Record, tap the pads, press Record again: that becomes a loop.</p>
      )}
    </div>
  );
}
