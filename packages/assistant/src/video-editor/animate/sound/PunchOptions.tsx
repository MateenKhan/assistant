import { PunchSheet } from '../legacy/cutting-room/drums/punch-sheet';
import rows from '../rows/audio-rows.module.css';
import { useAnimateAudio } from '../rows/audio-store';
import { usePickedSoundPiece } from './selected-piece';
import { soundSheetNow } from './sound-film';

function staysOpen(): void {
  return undefined;
}

export default function PunchOptions(): JSX.Element {
  const picked = usePickedSoundPiece();
  const clip = picked?.kind.features.punch ? picked.facts : null;
  useAnimateAudio((state) => state.clips);
  const { input, selected } = soundSheetNow();
  return (
    <div className={rows.panel} data-testid="animate-punch-options" data-clip={clip?.id ?? ''}>
      {clip ? (
        <>
          <span className={rows.heading}>{clip.name}</span>
          <PunchSheet input={input} selected={selected} close={staysOpen} />
          <span className={rows.note}>Punch lifts the sound on each beat; soften lowers it between beats.</span>
        </>
      ) : (
        <span className={rows.note}>Pick a sound on the Audio lane; punch works on its beats.</span>
      )}
    </div>
  );
}
