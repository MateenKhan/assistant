export type TrackStage = {
  readonly input: AudioNode;
  readonly output: AudioNode;
};

export type TrackInsert = (context: BaseAudioContext, trackId: string) => TrackStage | null;

export const TRACK_INSERTS: TrackInsert[] = [];

export function addTrackInsert(insert: TrackInsert): void {
  if (!TRACK_INSERTS.includes(insert)) TRACK_INSERTS.push(insert);
}
