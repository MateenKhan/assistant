import { IconButton } from '../../components/IconButton';
import { ToggleChip, ToggleRow } from '../../components/ToggleChip';
import { useAnimate } from '../animate-store';
import { IconBeatAdd, IconBeatRemove, IconBeats, IconBeatsAgain } from '../legacy/cutting-room/tools/tool-icons';
import { useSoundBeats } from '../legacy/cutting-room/waves/use-sound-beats';
import { addBeatHere, beatMarkAt, clipTempo, findBeatsOnceMore, removeBeatHere } from '../sound/beat-marks';
import { useVideoClips } from '../video-clips';
import styles from './audio-rows.module.css';
import { selectedAudioClip, useAnimateAudio } from './audio-store';
import { clipBeatsMs, filmBeatsMs, nearestBeatMs, soundSourceOf, useAnimateBeats } from './beats-store';

const MS_PER_SECOND = 1000;

function snapVideoClipsToBeats(): number {
  const beats = filmBeatsMs(useAnimateAudio.getState().clips);
  if (beats.length === 0) return 0;
  let moved = 0;
  const clips = useVideoClips.getState().clips.map((clip) => {
    const nearest = nearestBeatMs(beats, clip.startS * MS_PER_SECOND);
    if (nearest === null || nearest === clip.startS * MS_PER_SECOND) return clip;
    moved += 1;
    return { ...clip, startS: nearest / MS_PER_SECOND };
  });
  useVideoClips.setState({ clips });
  return moved;
}

export default function BeatsOptions(): JSX.Element {
  const clip = useAnimateAudio(selectedAudioClip);
  const shown = useAnimateBeats((state) => state.shown);
  const snap = useAnimateBeats((state) => state.snap);
  const rhythm = useSoundBeats(clip ? soundSourceOf(clip) : null);
  const count = clip && rhythm ? clipBeatsMs(clip, rhythm.beatsMs).length : null;
  const hasVideo = useVideoClips((state) => state.clips.length > 0);
  const onMark = useAnimate((state) => (clip ? beatMarkAt(state.playMs) : false));
  const inside = useAnimate((state) =>
    clip ? state.playMs >= clip.startMs && state.playMs <= clip.startMs + clip.outMs - clip.inMs : false,
  );
  const tempo = clip && rhythm ? clipTempo(clip, rhythm) : null;
  return (
    <div className={styles.panel} data-testid="animate-beats-options" data-beats={count === null ? '' : String(count)}>
      {!clip && <span className={styles.note}>Add music with the Audio tool; its beats are found and marked on the Audio lane.</span>}
      {clip && (
        <span className={styles.note}>
          {count === null ? `Finding the beats in "${clip.name}"…` : `${count} beats marked in "${clip.name}".`}
        </span>
      )}
      <ToggleRow testId="animate-beats-toggles">
        <ToggleChip
          label="Show beats"
          pressed={shown}
          testId="animate-beats-shown"
          onClick={() => useAnimateBeats.setState({ shown: !shown })}
        />
        <ToggleChip
          label="Snap to beats"
          pressed={snap}
          testId="animate-beats-snap"
          onClick={() => useAnimateBeats.setState({ snap: !snap })}
        />
      </ToggleRow>
      <div className={styles.actions}>
        <IconButton
          icon={IconBeats}
          label="Move every video clip so it starts on the nearest beat"
          caption="Align"
          testId="animate-beats-snap-cuts"
          disabled={!hasVideo || !count}
          onClick={() => void snapVideoClipsToBeats()}
        />
        <IconButton
          icon={IconBeatAdd}
          label="Add a beat mark at the play line"
          caption="Add beat"
          testId="animate-beat-add"
          disabled={!clip || !rhythm || !inside || onMark}
          onClick={addBeatHere}
        />
        <IconButton
          icon={IconBeatRemove}
          label="Remove the beat mark at the play line"
          caption="Remove beat"
          testId="animate-beat-remove"
          disabled={!onMark}
          onClick={removeBeatHere}
        />
        <IconButton
          icon={IconBeatsAgain}
          label="Find the beats again, dropping marks changed by hand"
          caption="Find again"
          testId="animate-beats-again"
          disabled={!clip || !rhythm}
          onClick={findBeatsOnceMore}
        />
      </div>
      {tempo !== null && (
        <span className={styles.note} data-testid="animate-beats-tempo">
          Tempo: {Math.round(tempo)} beats a minute.
        </span>
      )}
      <span className={styles.note}>With snap on, music and cuts dragged on the timeline land on the nearest beat.</span>
    </div>
  );
}
