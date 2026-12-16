export { ComposerRecordButton } from './ComposerRecordButton';
export { ComposerStageSlot } from './ComposerStageSlot';
export { ComposerWorkspace } from './ComposerWorkspace';
export { applyMusic, currentMusic, parsedMusic } from './composer-file';
export {
  audibleTracks,
  type ComposerMusic,
  type ComposerTrack,
  EMPTY_MUSIC,
  MAX_TRACK_VOLUME,
  MS_PER_SECOND,
  musicEndMs,
  sampleKey,
} from './composer-model';
export { clearSelectedTrack, hasSelectedTrack, pasteTrackAt, removeSelectedTrack, removeTrackAndPick } from './composer-selection';
export {
  addTrack,
  changeTrack,
  type FavouriteToggle,
  freshId,
  movePiece,
  movePiecesOffRow,
  type PieceSpan,
  type PieceTrimGrip,
  pieceSpan,
  removeFavouriteAt,
  removeTrack,
  replaceMusic,
  setTrackFade,
  splitTrack,
  type TrimEdge,
  toggleFavourite,
  trimGripOf,
  useComposer,
} from './composer-store';
export {
  closeSheetWhenPadsShow,
  hidePads,
  openSheetWhenInstrumentsAsked,
  padKeyOf,
  patchComposerUi,
  showPads,
  useComposerUi,
} from './composer-ui';
export {
  FAVOURITES_INSTRUMENT,
  type FavouriteKit,
  type FavouritePad,
  favouriteCount,
  favouriteSlotOf,
  favouritesFull,
  type PadSound,
  type PadSource,
  soundOfPad,
} from './favourites';
export {
  type ComposerHost,
  composerHost,
  type HostFiles,
  type HostPlayback,
  type HostTransport,
  LOCAL_HOST,
  type SoundStage,
  setComposerHost,
  type ToolGridClasses,
  type TrackShaper,
  type TrackSoundPanelProps,
  type TrackSoundRef,
  type TutorialShareOutcome,
} from './host-port';
export { fadeInOf, fadeMostMs, fadeOutOf } from './piece-fades';

export const loadComposerOptions = () => import('./ComposerOptions');
export const loadComposerLane = () => import('./ComposerLane');
export const loadComposerRender = () => import('./composer-render');
export { splitSelectedAt, useSelectedSplitReady } from './composer-split';
