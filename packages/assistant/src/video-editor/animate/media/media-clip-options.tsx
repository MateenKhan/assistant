import { useState } from 'react';
import { IconButton } from '../../components/IconButton';
import { IconRetry } from '../../components/icons';
import { IconDelete } from '../../components/panel-icons';
import { ToggleChip, ToggleRow } from '../../components/ToggleChip';
import { DEFAULT_FADE_SECONDS, findEffect, makePieceEffect, type PieceEffect } from '../legacy/cutting-room/effects/piece-effects';
import { SPEEDS, type Speed } from '../legacy/cutting-room/model/timeline';
import { reverseReason } from '../legacy/cutting-room/plain/reverse';
import { IconBeatRemove } from '../legacy/cutting-room/tools/tool-icons';
import { IconMuted, IconSound, IconSplit } from '../legacy/cutting-room/ui/icons';
import { SliderField } from '../rows/audio-field';
import styles from '../rows/audio-rows.module.css';
import { kindOf, removeVideoClip, splitVideoClip, updateVideoClip, useVideoClips, type VideoClip, volumeOf } from '../video-clips';
import { asTakeClip } from './clip-piece';
import { removeClipSilences } from './clip-sound';
import { useAnimateMedia } from './media-store';
import { forgetTakeIfUnused } from './media-takes';
import { NoClipHint } from './NoClipHint';
import { playSeconds, useSelectedClip } from './selected-clip';

const PERCENT = 100;
const MOST_VOLUME_PERCENT = 200;
const VOLUME_STEP_PERCENT = 5;
const MOST_FADE_SECONDS = 5;
const FADE_STEP_SECONDS = 0.1;
const MS_PER_SECOND = 1000;
const FADE_IDS = ['fade-in', 'fade-out'] as const;
const FADE_WORDS: Readonly<Record<(typeof FADE_IDS)[number], string>> = {
  'fade-in': 'Fade in from black',
  'fade-out': 'Fade out to black',
};

function withEffect(effects: readonly PieceEffect[], id: string, value: number): PieceEffect[] {
  const others = effects.filter((effect) => effect.id !== id);
  const made = value > 0 ? makePieceEffect(id, value) : undefined;
  return made ? [...others, made] : others;
}

function deleteClip(clip: VideoClip): void {
  removeVideoClip(clip.id);
  const left = useVideoClips.getState().clips.some((each) => each.takeId === clip.takeId);
  const binned = useAnimateMedia.getState().bin.some((item) => item.takeId === clip.takeId);
  if (clip.recorded) forgetTakeIfUnused(clip.takeId, left || binned);
}

export function setClipEffect(clip: VideoClip, id: string, value: number): void {
  updateVideoClip(clip.id, (same) => ({
    ...same,
    effects: withEffect(same.effects ?? [], id, value),
  }));
}

function fadeSeconds(clip: VideoClip, id: string): number {
  const effect = findEffect(clip.effects ?? [], id);
  return effect ? (effect.lengthSeconds ?? DEFAULT_FADE_SECONDS) : 0;
}

function SoundControls({ clip }: { readonly clip: VideoClip }): JSX.Element {
  const [note, setNote] = useState<string | null>(null);
  const volume = Math.round(volumeOf(clip) * PERCENT);
  const removeSilences = (): void => {
    setNote('Listening for quiet stretches…');
    void removeClipSilences(clip).then((removedMs) =>
      setNote(removedMs > 0 ? `Removed ${(removedMs / MS_PER_SECOND).toFixed(1)} s of silence.` : 'No silence long enough to remove.'),
    );
  };
  return (
    <>
      <span className={styles.heading}>Sound</span>
      <div className={styles.actions}>
        <IconButton
          icon={clip.muted ? IconMuted : IconSound}
          label={clip.muted ? "Turn this clip's own sound back on" : "Silence this clip's own sound"}
          pressed={clip.muted === true}
          testId="animate-media-mute"
          hitPad
          onClick={() =>
            updateVideoClip(clip.id, (same) => ({
              ...same,
              muted: !same.muted,
            }))
          }
        />
        <IconButton
          icon={IconBeatRemove}
          label="Remove silences: cut out the quiet stretches of this clip"
          caption="Silences"
          testId="animate-media-silences"
          hitPad
          onClick={removeSilences}
        />
      </div>
      <SliderField
        label="Volume"
        shown={`${volume}%`}
        testId="animate-media-volume"
        value={volume}
        min={0}
        max={MOST_VOLUME_PERCENT}
        step={VOLUME_STEP_PERCENT}
        onChange={(value) =>
          updateVideoClip(clip.id, (same) => ({
            ...same,
            volume: value / PERCENT,
          }))
        }
      />
      {note && (
        <span className={styles.note} data-testid="animate-media-silences-note">
          {note}
        </span>
      )}
    </>
  );
}

export default function MediaClipOptions(): JSX.Element {
  const selected = useSelectedClip();
  if (!selected) return <NoClipHint testId="animate-clip-options" />;
  const { clip } = selected;
  const video = kindOf(clip) === 'video';
  const reverseWhy = video ? reverseReason(asTakeClip(clip, clip.id)) : 'Only a video clip can play backwards';
  return (
    <div className={styles.panel} data-testid="animate-clip-options" data-clip={clip.id}>
      <span className={styles.heading}>{clip.name}</span>
      <div className={styles.actions}>
        <IconButton
          icon={IconSplit}
          label="Split at the play line"
          caption="Split"
          testId="animate-media-split"
          hitPad
          onClick={() => splitVideoClip(clip.id, playSeconds())}
        />
        <IconButton
          icon={IconRetry}
          label={
            reverseWhy ?? (clip.reversed ? 'Play forwards again' : 'Reverse: play this clip backwards. To reverse a part, split it first')
          }
          caption="Reverse"
          pressed={clip.reversed === true}
          disabled={reverseWhy !== null}
          explainOnPress
          testId="animate-media-reverse"
          hitPad
          onClick={() =>
            updateVideoClip(clip.id, (same) => ({
              ...same,
              reversed: !same.reversed,
            }))
          }
        />
        <IconButton
          icon={IconDelete}
          label={clip.recorded ? 'Delete this take' : 'Delete this clip'}
          caption="Delete"
          tone="danger"
          testId="animate-media-delete"
          hitPad
          onClick={() => deleteClip(clip)}
        />
      </div>
      {video && (
        <>
          <span className={styles.heading}>Speed</span>
          <ToggleRow testId="animate-media-speed">
            {SPEEDS.map((speed: Speed) => (
              <ToggleChip
                key={speed}
                label={`${speed}×`}
                pressed={(clip.speed ?? 1) === speed}
                testId={`animate-media-speed-${speed}`}
                onClick={() => updateVideoClip(clip.id, (same) => ({ ...same, speed }))}
              />
            ))}
          </ToggleRow>
          <SoundControls clip={clip} />
        </>
      )}
      {FADE_IDS.map((id) => (
        <SliderField
          key={id}
          label={FADE_WORDS[id]}
          shown={`${fadeSeconds(clip, id).toFixed(1)} s`}
          testId={`animate-media-${id}`}
          value={fadeSeconds(clip, id)}
          min={0}
          max={MOST_FADE_SECONDS}
          step={FADE_STEP_SECONDS}
          onChange={(value) => setClipEffect(clip, id, value)}
        />
      ))}
    </div>
  );
}
