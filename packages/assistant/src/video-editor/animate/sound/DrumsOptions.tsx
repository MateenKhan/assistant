import { DrumsSheet } from '../legacy/cutting-room/drums/drums-sheet';
import rows from '../rows/audio-rows.module.css';
import { useAnimateAudio } from '../rows/audio-store';
import { usePickedSoundPiece } from './selected-piece';
import { soundSheetNow } from './sound-film';

function staysOpen(): void {
  return undefined;
}

export default function DrumsOptions(): JSX.Element {
  const picked = usePickedSoundPiece();
  const clip = picked?.kind.features.drums ? picked.facts : null;
  useAnimateAudio((state) => state.clips);
  const { input, selected } = soundSheetNow();
  return (
    <div className={rows.panel} data-testid="animate-drums-options" data-clip={clip?.id ?? ''}>
      {clip ? (
        <>
          <span className={rows.heading}>{clip.name}</span>
          <DrumsSheet input={input} selected={selected} close={staysOpen} />
          <span className={rows.note}>The drum hits land on the beats found in this sound, while playing and in the exported film.</span>
        </>
      ) : (
        <span className={rows.note}>Pick a sound on the Audio lane; drums are laid on its beats.</span>
      )}
    </div>
  );
}
