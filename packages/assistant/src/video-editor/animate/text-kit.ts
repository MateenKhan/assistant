import type { Film, TextItem as PortItem, TextPiece as PortPiece, SheetInput, TextKit } from '../packages/text';
import { EDITOR_EVENT_KINDS } from './legacy/cutting-room/event-kinds/editor-event-kinds';
import { filmWithEvents } from './legacy/cutting-room/event-kinds/listed-film';
import { loadFilmFonts } from './legacy/cutting-room/export/film-fonts';
import { NO_REPEAT, restoredEventList } from './legacy/cutting-room/host/event-list-data';
import { IconEventList } from './legacy/cutting-room/host/event-list-icon';
import { IconDelete, IconObjects, IconPresets, IconRename } from './legacy/cutting-room/host/icons';
import { highlightAt } from './legacy/cutting-room/model/caption-turns';
import { captionPiece, captionSplitPieces, splitCaption } from './legacy/cutting-room/model/captions';
import { samePlainValue } from './legacy/cutting-room/model/same-value';
import { restoredTextTracks } from './legacy/cutting-room/model/saved-text';
import { deleteText, moveText, setTextContent, setTextPlacement, trimText } from './legacy/cutting-room/model/text-items';
import type { TextPiece } from './legacy/cutting-room/model/text-piece';
import { cameraClip, type Edit, EMPTY_EDIT } from './legacy/cutting-room/model/timeline';
import { drawOverlayAt } from './legacy/cutting-room/overlays/draw-overlay';
import { isOverlay, overlayJobOf, overlayName, withOverlayAt } from './legacy/cutting-room/overlays/overlay-piece';
import { OVERLAY_ROWS, overlayRow } from './legacy/cutting-room/overlays/overlay-rows';
import { clampPlacement } from './legacy/cutting-room/placement/placement';
import { placementMatrix } from './legacy/cutting-room/placement/placement-geometry';
import { withMotion } from './legacy/cutting-room/sheets/text-number-rows';
import { isCaption } from './legacy/cutting-room/text/caption-item';
import { CAPTION_STYLES } from './legacy/cutting-room/text/caption-styles';
import { drawTextAt, prepareTextDrawing, type TextDrawing } from './legacy/cutting-room/text/draw';
import { FIRST_FONT, fontRow } from './legacy/cutting-room/text/font-catalogue';
import { isFontReady } from './legacy/cutting-room/text/font-loader';
import { ADD_ONS } from './legacy/cutting-room/text/motion/add-on-rows';
import { ENTRANCES } from './legacy/cutting-room/text/motion/entrance-rows';
import {
  DEFAULT_MOTION,
  INTENSITY_MAX_PERCENT,
  MOTION_DELAY_MAX_MS,
  MOTION_DURATION_MAX_MS,
  MOTION_DURATION_MIN_MS,
  NO_ADD_ON,
  NO_ENTRANCE,
} from './legacy/cutting-room/text/motion/text-motion';
import type { TextItem } from './legacy/cutting-room/text/text-item';
import { baseSizePx } from './legacy/cutting-room/text/text-item';
import { withTextAt, withTextPiece } from './legacy/cutting-room/tools/piece-changes';
import { selectedIn } from './legacy/cutting-room/tools/selected';
import { IconCaption, IconColour, IconEditText, IconEffects, IconTransform } from './legacy/cutting-room/tools/tool-icons';
import type { ToolSelection, ToolsInput } from './legacy/cutting-room/tools/tool-input';
import { IconSplit, IconTitleCard } from './legacy/cutting-room/ui/icons';

const LENGTH_PIECE_ID = 'animate-text-length';
const SPLIT_PROBE_ID = 'animate-text-split-probe';
const nothing = (): void => undefined;

const asEdit = (film: Film): Edit => film as Edit;
const asItem = (item: PortItem): TextItem => item as TextItem;
const asPiece = (piece: PortPiece): TextPiece => piece as TextPiece;

function selectionOf(pieceId: string | null): ToolSelection {
  return pieceId === null ? { kind: 'none' } : { kind: 'text', itemId: pieceId };
}

export const INTERIOR_TEXT_KIT: TextKit = {
  film: (textTracks, eventList, lengthMs) => {
    const base: Edit = {
      ...EMPTY_EDIT,
      clips: [cameraClip(LENGTH_PIECE_ID, Math.max(1, lengthMs))],
      textTracks: textTracks as Edit['textTracks'],
    };
    return eventList.length > 0 ? { ...base, eventList: eventList as Edit['eventList'] } : base;
  },
  filmWithEvents: (film) => filmWithEvents(asEdit(film)),
  restoredTextTracks,
  restoredEventList: (raw) => restoredEventList(raw),
  samePlainValue,
  selectedIn: (film, pieceId) => selectedIn(asEdit(film), selectionOf(pieceId)),
  sheetInput: (film, pieceId, playMs, handlers) => {
    const input: ToolsInput = {
      selection: selectionOf(pieceId),
      film: asEdit(film),
      playMs,
      onChange: handlers.onChange,
      onDone: nothing,
      onSelect: (selection) => handlers.onSelect(selection.kind === 'text' ? selection.itemId : null),
      newId: handlers.newId,
      onAddFromDevice: nothing,
      onAddMusic: nothing,
    };
    return input as unknown as SheetInput;
  },
  withTextAt: (film, ms, pieceId, trackId) => withTextAt(asEdit(film), ms, pieceId, trackId),
  withCaptionAt: (film, ms, pieceId, trackId) => withTextPiece(asEdit(film), captionPiece(pieceId, ms), trackId),
  withOverlayAt: (film, ms, row, pieceId, trackId) => {
    const full = overlayRow(row.id);
    return full ? withOverlayAt(asEdit(film), ms, full, pieceId, trackId) : film;
  },
  moveText: (film, pieceId, startMs) => moveText(asEdit(film), pieceId, startMs),
  trimText: (film, pieceId, edge, deltaMs) => trimText(asEdit(film), pieceId, edge, deltaMs),
  deleteText: (film, pieceId) => deleteText(asEdit(film), pieceId),
  setTextContent: (film, pieceId, content) => setTextContent(asEdit(film), pieceId, asItem(content)),
  setTextPlacement: (film, pieceId, placement) => setTextPlacement(asEdit(film), pieceId, clampPlacement(placement)),
  splitCaption: (film, pieceId, newId) => splitCaption(asEdit(film), pieceId, newId),
  canSplitCaption: (piece) => captionSplitPieces(asPiece(piece), () => SPLIT_PROBE_ID) !== null,
  isOverlay,
  overlayName,
  isCaption,
  loadFilmFonts: (textTracks) => loadFilmFonts(asEdit({ textTracks }).textTracks),
  isFontReady,
  prepareDrawing: (context, item, baseSize, boxWidth) =>
    prepareTextDrawing(context, asItem(item), fontRow(item.fontId) ?? FIRST_FONT, baseSize, boxWidth),
  drawTextAt: (context, drawing, matrix, localMs, pieceMs, highlight) =>
    drawTextAt(context, drawing as TextDrawing, matrix, localMs, pieceMs, highlight),
  placementMatrix,
  highlightAt,
  overlayJob: (piece) => overlayJobOf(asPiece(piece)),
  drawOverlayAt: (context, job, matrix, localMs, pieceMs) =>
    drawOverlayAt(context, job as NonNullable<ReturnType<typeof overlayJobOf>>, matrix, localMs, pieceMs),
  baseSizePx,
  withMotion,
  noRepeat: NO_REPEAT,
  defaultMotion: DEFAULT_MOTION,
  motionLimits: {
    lengthMinMs: MOTION_DURATION_MIN_MS,
    lengthMaxMs: MOTION_DURATION_MAX_MS,
    delayMaxMs: MOTION_DELAY_MAX_MS,
    strengthMaxPercent: INTENSITY_MAX_PERCENT,
  },
  noEntrance: NO_ENTRANCE,
  noAddOn: NO_ADD_ON,
  entrances: ENTRANCES,
  addOns: ADD_ONS,
  captionStyles: CAPTION_STYLES,
  overlayRows: OVERLAY_ROWS,
  eventKinds: EDITOR_EVENT_KINDS,
  icons: {
    caption: IconCaption,
    colour: IconColour,
    editText: IconEditText,
    effects: IconEffects,
    transform: IconTransform,
    split: IconSplit,
    titleCard: IconTitleCard,
    delete: IconDelete,
    rename: IconRename,
    objects: IconObjects,
    presets: IconPresets,
    eventList: IconEventList,
  },
};
