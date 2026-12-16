import { type ReactNode, useMemo } from 'react';
import { IconButton } from '../../components/IconButton';
import { hueColour } from '../../components/icon-hue';
import { PlayPauseButton, playButtonState } from '../../components/PlayPauseButton';
import { IconRedo, IconSelect, IconUndo } from '../../components/PanelIcons';
import { TOOLBAR_HUE } from '../video-editor/tool-hues';
import { useTimelineHost } from './host-scope';
import { ShortcutSettings } from './ShortcutSettings';
import { openShortcuts, shownCombo } from './shortcut-map';
import { TimelineRemoveButton } from './TimelineRemoveButton';
import { LANE_HEADER_PX } from './timeline-size';
import { shownButtons, type TimelineButton } from './toolbar-buttons';
import { IconFitWidth, IconKeyboard, IconMagnet, IconRazor, IconSplit, IconZoomIn, IconZoomOut } from './ToolbarIcons';

const MS_PER_SECOND = 1000;

function HistoryGroup(): JSX.Element | null {
  const { classes, edits } = useTimelineHost();
  const { undo, redo } = edits;
  if (!undo || !redo) return null;
  return (
    <div className={classes.toolGroup} data-testid="timeline-history">
      <IconButton icon={IconUndo} label="Undo" testId="timeline-undo" side="top" onClick={undo} />
      <IconButton icon={IconRedo} label="Redo" testId="timeline-redo" side="top" onClick={redo} />
    </div>
  );
}

export function TimelineToolbar({
  freeCameraButton,
  transportExtra,
  buttons,
}: Readonly<{
  freeCameraButton: boolean;
  transportExtra?: ReactNode;
  buttons?: readonly TimelineButton[];
}>): JSX.Element {
  const { view, moves, classes, edits, toolbar, splitLabel, usePhone } = useTimelineHost();
  const phone = usePhone();
  const playing = view.use((state) => state.playing);
  const playMs = view.use((state) => state.playMs);
  const lengthMs = view.use((state) => state.lengthMs);
  const snap = view.use((state) => state.snap);
  const toolMode = view.use((state) => state.toolMode);
  const splitReady = edits.useSplitReady();
  const { Rate, EditExtra, End } = toolbar;
  const shows = useMemo(() => shownButtons(buttons), [buttons]);
  const tools = shows('select') || shows('razor') || shows('split') || (shows('editExtra') && EditExtra !== null);
  return (
    <div className={classes.toolbar} data-testid="animate-toolbar" data-tip-float="">
      {shows('play') && (
        <PlayPauseButton
          state={playButtonState(playing)}
          onPress={moves.togglePlay}
          testId="animate-play"
          round={{ className: classes.playButton, iconStyle: hueColour(TOOLBAR_HUE.play) }}
        />
      )}
      {transportExtra}
      {shows('time') && (
        <span className={classes.time} data-testid="animate-time">
          {(playMs / MS_PER_SECOND).toFixed(2)} / {(lengthMs / MS_PER_SECOND).toFixed(1)} s
        </span>
      )}
      {shows('rate') && Rate && <Rate />}
      {phone && shows('history') && <HistoryGroup />}
      {!phone && shows('zoom') && (
        <div className={classes.toolGroup}>
          <IconButton
            icon={IconZoomOut}
            hue={TOOLBAR_HUE.zoom}
            label="Zoom out (−)"
            testId="animate-zoom-out"
            side="top"
            onClick={() => moves.zoomBy(1 / moves.zoomStep)}
          />
          <IconButton
            icon={IconFitWidth}
            hue={TOOLBAR_HUE.zoom}
            label="Fit the film to the timeline"
            testId="animate-fit"
            side="top"
            onClick={() => moves.zoomToFit(LANE_HEADER_PX)}
          />
          <IconButton
            icon={IconZoomIn}
            hue={TOOLBAR_HUE.zoom}
            label="Zoom in (+)"
            testId="animate-zoom-in"
            side="top"
            onClick={() => moves.zoomBy(moves.zoomStep)}
          />
        </div>
      )}
      {tools && <span className={classes.toolDivider} aria-hidden="true" />}
      {tools && (
        <div className={classes.toolGroup}>
          {shows('select') && (
            <IconButton
              icon={IconSelect}
              label="Select (V)"
              pressed={toolMode === 'select'}
              testId="animate-tool-select"
              side="top"
              onClick={() => view.patch({ toolMode: 'select' })}
            />
          )}
          {shows('razor') && (
            <IconButton
              icon={IconRazor}
              hue={TOOLBAR_HUE.cut}
              label="Razor: click a clip to cut it (C)"
              pressed={toolMode === 'razor'}
              testId="animate-tool-razor"
              side="top"
              onClick={() => view.patch({ toolMode: 'razor' })}
            />
          )}
          {shows('split') && (
            <IconButton
              icon={IconSplit}
              hue={TOOLBAR_HUE.cut}
              label={splitLabel}
              disabled={!splitReady}
              testId="animate-split"
              side="top"
              onClick={edits.split}
            />
          )}
          {shows('editExtra') && EditExtra && <EditExtra />}
        </div>
      )}
      {shows('snap') && <span className={classes.toolDivider} aria-hidden="true" />}
      {shows('snap') && (
        <IconButton
          icon={IconMagnet}
          hue={TOOLBAR_HUE.snap}
          label={snap ? 'Snapping on: clips snap to edges and the play line' : 'Snapping off'}
          pressed={snap}
          testId="animate-snap"
          side="top"
          onClick={() => view.patch({ snap: !snap })}
        />
      )}
      {!phone && shows('shortcuts') && (
        <IconButton
          icon={IconKeyboard}
          label={`Keyboard shortcuts (${shownCombo('Ctrl+Alt+K')})`}
          testId="animate-shortcuts"
          side="top"
          onClick={() => openShortcuts(true)}
        />
      )}
      {!phone && shows('shortcuts') && <ShortcutSettings />}
      <span className={classes.toolSpace} />
      {shows('end') && End && <End freeCameraButton={freeCameraButton} />}
      {shows('remove') && <TimelineRemoveButton hue={TOOLBAR_HUE.remove} />}
    </div>
  );
}
