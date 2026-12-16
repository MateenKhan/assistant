export { AnimateOverlayLane, AnimateTextLane } from './AnimateTextLane';
export * from './host-port';
export * from './motion/entrance-list';
export { TextPictureSlot } from './TextPictureSlot';
export {
  addCaptionAt,
  addEventAt,
  addOverlayAt,
  addTextAt,
  type LoopEventRow,
  setLoopEvents,
} from './text-actions';
export { screenPlacementOf, textBoxOf, textPlacementOf } from './text-box';
export { startTextDrag } from './text-drag';
export { installTextGestures } from './text-gesture-port';
export {
  applyTextFilm,
  currentTextFilm,
  drawnAnimateText,
  loadAnimateText,
  newTextId,
  type SavedText,
  savedAnimateText,
  selectText,
  useAnimateText,
} from './text-store';

export const loadTextOptions = () => import('./TextOptions');
export const loadCaptionOptions = () => import('./CaptionOptions');
export const loadOverlayOptions = () => import('./OverlayOptions');
export const loadPresetsOptions = () => import('./PresetsOptions');
export const loadFilmEventsOptions = () => import('./FilmEventsOptions');
