import { useEffect, useRef, useState } from 'react';
import { IconButton } from '../../components/IconButton';
import { IconRename } from '../../components/panel-icons';
import { useAnimate } from '../animate-store';
import { hasSoundLibrary } from '../../cutting-room/host/hosted';
import { keepLibrarySound, loadSoundKind } from '../legacy/cutting-room/sounds/sound-library';
import type { SoundItem } from '../legacy/cutting-room/sounds/sound-list';
import { importMedia } from '../legacy/cutting-room/storage/import-media';
import { AUDIO_ACCEPT } from '../legacy/cutting-room/storage/media-accept';
import { IconPickFile, IconRemoveClip } from '../legacy/cutting-room/ui/icons';
import { decibelsOf, volumeOfDecibels } from '../sound/decibels';
import { AUDIO_MOST_VOLUME } from '../sound/kinds/audio-kind';
import { usePickedSoundPiece } from '../sound/selected-piece';
import { useSoundSettings } from '../sound/sound-settings';
import { SliderField } from './audio-field';
import styles from './audio-rows.module.css';
import { type ListedSound, SoundList } from './audio-sound-list';
import { placeSound, useAnimateAudio } from './audio-store';

const MS_PER_SECOND = 1000;
const PERCENT = 100;
const FADE_STEP_S = 0.1;
const VOLUME_STEP = 0.01;
const MUSIC_KINDS = ['music-plain', 'music-beat'] as const;
const QUIETEST_DB = -40;
const LOUDEST_DB = 20;
const DB_STEP = 0.5;
const DB_DIGITS = 1;

function audioDecibels(volume: number): number {
  return decibelsOf(volume, QUIETEST_DB);
}

function decibelWords(volume: number): string {
  return volume > 0 ? `${audioDecibels(volume).toFixed(DB_DIGITS)} dB` : 'silent';
}

type Library = {
  readonly items: readonly SoundItem[];
  readonly failed: boolean;
  readonly loading: boolean;
};

function useMusicLibrary(): Library {
  const [library, setLibrary] = useState<Library>({
    items: [],
    failed: false,
    loading: true,
  });
  useEffect(() => {
    if (!hasSoundLibrary()) {
      setLibrary({ items: [], failed: false, loading: false });
      return undefined;
    }
    let live = true;
    Promise.all(MUSIC_KINDS.map((kind) => loadSoundKind(kind)))
      .then((lists) => live && setLibrary({ items: lists.flat(), failed: false, loading: false }))
      .catch(() => live && setLibrary({ items: [], failed: true, loading: false }));
    return () => {
      live = false;
    };
  }, []);
  return library;
}

function LineButton({ clipId, edit }: Readonly<{ clipId: string; edit: (id: string | null) => void }>): JSX.Element {
  const editing = useSoundSettings((state) => state.editingLineId === clipId);
  return (
    <IconButton
      icon={IconRename}
      label={editing ? 'Stop editing the volume line' : 'Edit the volume line on the clip'}
      caption="Line"
      testId="animate-audio-volume-line"
      pressed={editing}
      onClick={() => edit(editing ? null : clipId)}
    />
  );
}

function SelectedClip(): JSX.Element | null {
  const piece = usePickedSoundPiece();
  if (!piece) return <span className={styles.note}>Add music, then drag it on the Audio lane to move it or its edges to trim it.</span>;
  const { facts } = piece;
  const { volume: setVolume, fades: setFade, volumeLine, remove } = piece.kind.features;
  const fadeMostS = (facts.fadeMostMs ?? 0) / MS_PER_SECOND;
  const volume = facts.volume ?? 0;
  const fadeInMs = facts.fadeInMs ?? 0;
  const fadeOutMs = facts.fadeOutMs ?? 0;
  return (
    <div className={styles.panel} data-testid="animate-audio-selected" data-clip={facts.id}>
      <span className={styles.heading}>{facts.name}</span>
      {setVolume && (
        <>
          <SliderField
            label="Volume"
            shown={`${Math.round(volume * PERCENT)}% · ${decibelWords(volume)}`}
            testId="animate-audio-volume"
            value={volume}
            min={0}
            max={facts.volumeMost ?? AUDIO_MOST_VOLUME}
            step={VOLUME_STEP}
            onChange={(next) => setVolume(facts.id, next)}
          />
          <SliderField
            label="Volume in dB"
            shown={decibelWords(volume)}
            testId="animate-audio-volume-db"
            value={audioDecibels(volume)}
            min={QUIETEST_DB}
            max={LOUDEST_DB}
            step={DB_STEP}
            onChange={(db) => setVolume(facts.id, volumeOfDecibels(db, QUIETEST_DB))}
          />
        </>
      )}
      {setFade && (
        <>
          <SliderField
            label="Fade in"
            shown={`${(fadeInMs / MS_PER_SECOND).toFixed(1)} s`}
            testId="animate-audio-fade-in"
            value={fadeInMs / MS_PER_SECOND}
            min={0}
            max={fadeMostS}
            step={FADE_STEP_S}
            onChange={(seconds) => setFade(facts.id, 'in', seconds * MS_PER_SECOND)}
          />
          <SliderField
            label="Fade out"
            shown={`${(fadeOutMs / MS_PER_SECOND).toFixed(1)} s`}
            testId="animate-audio-fade-out"
            value={fadeOutMs / MS_PER_SECOND}
            min={0}
            max={fadeMostS}
            step={FADE_STEP_S}
            onChange={(seconds) => setFade(facts.id, 'out', seconds * MS_PER_SECOND)}
          />
        </>
      )}
      <div className={styles.actions}>
        {volumeLine && <LineButton clipId={facts.id} edit={volumeLine} />}
        {remove && (
          <IconButton
            icon={IconRemoveClip}
            label="Remove this music from the film"
            caption="Remove"
            testId="animate-audio-remove"
            onClick={() => remove(facts.id)}
          />
        )}
      </div>
    </div>
  );
}

export default function AudioOptions(): JSX.Element {
  const input = useRef<HTMLInputElement>(null);
  const kept = useAnimateAudio((state) => state.sounds);
  const library = useMusicLibrary();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const fromFiles = async (files: readonly File[]): Promise<void> => {
    const sounds = await importMedia(files);
    let at = useAnimate.getState().playMs;
    for (const sound of sounds) at += placeSound(sound, at).outMs;
    if (sounds.length < files.length) setProblem('Some files were not sound files the browser can read.');
  };
  const fromLibrary = async (sound: ListedSound, startMs: number): Promise<void> => {
    const item = library.items.find((each) => each.id === sound.id);
    if (!item) return;
    setBusyId(item.id);
    try {
      const keptSound = await keepLibrarySound(item);
      placeSound(
        {
          fileId: keptSound.fileId,
          name: item.title,
          durationMs: keptSound.lengthMs,
        },
        startMs,
      );
    } catch {
      setProblem(`"${item.title}" could not be fetched. Check the connection and try again.`);
    } finally {
      setBusyId(null);
    }
  };
  const keptList: ListedSound[] = kept.map((sound) => ({
    id: sound.fileId,
    name: sound.name,
    durationMs: sound.durationMs,
  }));
  const libraryList: ListedSound[] = library.items.map((item) => ({
    id: item.id,
    name: item.title,
    durationMs: item.seconds * MS_PER_SECOND,
  }));
  return (
    <div className={styles.panel} data-testid="animate-audio-options">
      <div className={styles.actions}>
        <IconButton
          icon={IconPickFile}
          tone="accent"
          label="Add music or a sound from a file"
          caption="File"
          testId="animate-audio-file"
          onClick={() => input.current?.click()}
        />
        <input
          ref={input}
          className={styles.hidden}
          type="file"
          accept={AUDIO_ACCEPT}
          multiple
          data-testid="animate-audio-file-input"
          onChange={(event) => {
            const files = [...(event.target.files ?? [])];
            event.target.value = '';
            if (files.length > 0) void fromFiles(files);
          }}
        />
      </div>
      {problem && (
        <span className={styles.problem} role="alert">
          {problem}
        </span>
      )}
      <SelectedClip />
      {keptList.length > 0 && (
        <>
          <span className={styles.heading}>In this film</span>
          <SoundList
            sounds={keptList}
            testId="animate-audio-kept"
            onPlace={(sound, startMs) => {
              const found = kept.find((each) => each.fileId === sound.id);
              if (found) placeSound(found, startMs);
            }}
          />
        </>
      )}
      {hasSoundLibrary() && <span className={styles.heading}>Music library</span>}
      {hasSoundLibrary() && library.loading && <span className={styles.note}>Loading music…</span>}
      {hasSoundLibrary() && library.failed && <span className={styles.note}>The music library could not be reached. Add music from a file instead.</span>}
      {hasSoundLibrary() && (
        <SoundList
          sounds={libraryList}
          testId="animate-audio-library"
          busyId={busyId}
          onPlace={(sound, startMs) => void fromLibrary(sound, startMs)}
        />
      )}
    </div>
  );
}
