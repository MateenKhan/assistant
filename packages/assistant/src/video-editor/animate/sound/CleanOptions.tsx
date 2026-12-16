import { useState } from 'react';
import { IconButton } from '../../components/IconButton';
import { ToggleChip, ToggleRow } from '../../components/ToggleChip';
import { IconRemoveSilences } from '../legacy/cutting-room/host/icons';
import { audioDurationMs } from '../legacy/cutting-room/model/timeline';
import rows from '../rows/audio-rows.module.css';
import { useAnimateAudio } from '../rows/audio-store';
import { usePickedSoundPiece } from './selected-piece';
import { clipWithout, quietRangesKept } from './silences';
import { setEvenLoudness, useSoundSettings } from './sound-settings';

const MS_PER_SECOND = 1000;
const SECONDS_DIGITS = 1;

type Outcome = { readonly busy: boolean; readonly words: string | null };

async function removeSilences(clipId: string): Promise<string> {
  const clip = useAnimateAudio.getState().clips.find((each) => each.id === clipId);
  if (!clip) return 'Pick a sound on the Audio lane first.';
  const kept = await quietRangesKept(clip);
  if (!kept) return 'This sound could not be read.';
  const parts = clipWithout(clip, kept, (index) => `${clip.id}-${Date.now().toString(36)}-${index}`);
  const beforeMs = audioDurationMs(clip);
  const afterMs = parts.reduce((sum, part) => sum + audioDurationMs(part), 0);
  if (parts.length === 0 || beforeMs - afterMs <= 0) return 'No quiet stretches long enough to remove.';
  useAnimateAudio.setState((state) => ({
    clips: state.clips.flatMap((each) => (each.id === clip.id ? parts : [each])),
  }));
  const removedS = ((beforeMs - afterMs) / MS_PER_SECOND).toFixed(SECONDS_DIGITS);
  return `Removed ${removedS} s of quiet in ${parts.length} pieces.`;
}

export default function CleanOptions(): JSX.Element {
  const picked = usePickedSoundPiece();
  const clip = picked?.kind.features.silences ? picked.facts : null;
  const even = useSoundSettings((state) => state.evenLoudness);
  const [outcome, setOutcome] = useState<Outcome>({ busy: false, words: null });
  return (
    <div className={rows.panel} data-testid="animate-clean-options">
      <ToggleRow testId="animate-loudness-toggles">
        <ToggleChip label="Even loudness" pressed={even} testId="animate-even-loudness" onClick={() => setEvenLoudness(!even)} />
      </ToggleRow>
      <span className={rows.note}>
        Even loudness brings the whole film&apos;s sound to one steady level while playing and in the exported film.
      </span>
      <span className={rows.heading}>{clip ? clip.name : 'No sound picked'}</span>
      <div className={rows.actions}>
        <IconButton
          icon={IconRemoveSilences}
          label="Remove the quiet stretches from the picked sound"
          caption="Silences"
          testId="animate-remove-silences"
          disabled={!clip || outcome.busy}
          onClick={() => {
            if (!clip) return;
            setOutcome({ busy: true, words: null });
            void removeSilences(clip.id).then((words) => setOutcome({ busy: false, words }));
          }}
        />
      </div>
      {outcome.words && (
        <span className={rows.note} data-testid="animate-silences-result">
          {outcome.words}
        </span>
      )}
    </div>
  );
}
