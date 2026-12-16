import { type PointerEvent as ReactPointerEvent, type TransitionEvent, useCallback, useEffect, useRef, useState } from 'react';
import { IconButton } from '../../components/IconButton';
import { IconClose } from '../../components/EditorIcons';
import { ComposerRecordButton, closeSheetWhenPadsShow, useComposerUi } from '../../packages/composer';
import { Timeline as AnimateTimeline, TimelineToolbar as AnimateToolbar } from '../../packages/timeline';
import { useFold } from '../../packages/video-editor';
import animateStyles from '../animate-view.module.css';
import { patchAnimate, useAnimate } from '../animate-store';
import { animateSurface } from '../animate-surface';
import { toolPicked } from '../composer-host';
import { filterToolsForWorkspace } from '../tools/workspace-filter';
import { AnimateHistorySlot } from '../desktop/AnimateHeaderSlots';
import { AnimateExportButton } from '../export/AnimateExportButton';
import { COMPOSER_TOOL_ID, useComposing } from '../use-composing';
import styles from './animate-phone.module.css';
import { FoldGrabber, FoldPill } from './PhoneFold';
import { PhoneToolBar } from './PhoneToolBar';
import { PhoneToolSheet } from './PhoneToolSheet';
import { usePadsSplit } from './use-pads-split';
import { useRequestedToolSheet } from './use-requested-tool-sheet';

function Transport({ composing }: Readonly<{ composing: boolean }>): JSX.Element {
  return (
    <div className={styles.transport} data-testid="animate-phone-transport">
      <AnimateToolbar freeCameraButton={false} transportExtra={composing ? <ComposerRecordButton /> : undefined} />
    </div>
  );
}

export function AnimatePhone(): JSX.Element {
  const pathEditor = useAnimate((state) => state.pathEditor);
  const phoneStack = useAnimate((state) => state.phoneStack);
  const phoneDockPx = useAnimate((state) => state.phoneDockPx);
  const [openId, setOpenId] = useState<string | null>(null);
  const { rows: allRows, Picture, PathEditor, close, scene } = animateSurface();
  const workspace = useAnimate((state) => state.workspace);
  const visibleRows = allRows.filter((row) => row.shownWhen?.() ?? true);
  const rows = filterToolsForWorkspace(visibleRows, workspace, scene);
  const openRow = rows.find((row) => row.id === openId) ?? null;
  useEffect(() => closeSheetWhenPadsShow(() => setOpenId(null)), []);
  const openTool = useCallback((toolId: string) => {
    toolPicked(toolId);
    setOpenId(toolId);
  }, []);
  useRequestedToolSheet(openTool);
  const dock = useRef<HTMLDivElement>(null);
  const fold = useFold(dock);
  const lanes = useRef<HTMLDivElement>(null);
  const padsOf = useCallback(() => dock.current?.previousElementSibling ?? null, []);
  const split = usePadsSplit(lanes, padsOf);
  const padsShown = useComposerUi((state) => state.shown);
  const composing = useComposing(padsShown || openId === COMPOSER_TOOL_ID);
  const lanesSized = padsShown && split.lanesPx !== null;
  const settled = (event: TransitionEvent<HTMLDivElement>): void => {
    if (event.target === event.currentTarget && event.propertyName === 'transform') fold.onDockSettled();
  };
  const foldAway = (): void => {
    setOpenId(null);
    fold.fold();
  };

  const onGrabberResize = (event: ReactPointerEvent<HTMLElement>): void => {
    if (padsShown) {
      split.onGrabberDown(event);
      return;
    }
    const lanesEl = lanes.current;
    if (!lanesEl) {
      fold.onGrabberDown(event);
      return;
    }
    const startY = event.clientY;
    const startH = lanesEl.getBoundingClientRect().height;
    let dragged = false;
    const dir = phoneStack === 'dock-top' ? 1 : -1;
    const onMove = (moveEvent: PointerEvent): void => {
      const dy = (moveEvent.clientY - startY) * dir;
      if (!dragged && Math.abs(dy) < 8) return;
      dragged = true;
      const maxH = Math.round(window.innerHeight * 0.56);
      patchAnimate({ phoneDockPx: Math.max(96, Math.min(maxH, Math.round(startH + dy))) });
    };
    const onUp = (): void => {
      window.removeEventListener('pointermove', onMove, true);
      window.removeEventListener('pointerup', onUp, true);
      window.removeEventListener('pointercancel', onUp, true);
    };
    window.addEventListener('pointermove', onMove, true);
    window.addEventListener('pointerup', onUp, true);
    window.addEventListener('pointercancel', onUp, true);
    fold.onGrabberDown(event);
  };

  const dockView = (
    <div
      ref={dock}
      className={styles.dock}
      data-testid="animate-phone-dock"
      data-sheet={openRow ? 'open' : undefined}
      onTransitionEnd={settled}
    >
      <FoldGrabber
        onPointerDown={onGrabberResize}
        onFold={padsShown ? split.toggle : foldAway}
      />
      <Transport composing={composing} />
      <div
        className={styles.lanesCell}
        data-testid="animate-phone-lanes-cell"
        style={phoneDockPx !== null && !openRow && !lanesSized ? { height: phoneDockPx, overflow: 'hidden' } : undefined}
      >
        <div
          ref={lanes}
          className={styles.timeline}
          data-sized={lanesSized || (phoneDockPx !== null && !openRow) ? 'true' : undefined}
          style={lanesSized ? { height: split.lanesPx ?? undefined } : undefined}
        >
          <AnimateTimeline />
        </div>
        {openRow && <PhoneToolSheet row={openRow} onClose={() => setOpenId(null)} />}
      </div>
      <PhoneToolBar
        rows={rows}
        openId={openId}
        label="Animation tools"
        onToggle={(row) => {
          if (row.id !== openId) toolPicked(row.id);
          setOpenId(row.id === openId ? null : row.id);
        }}
      />
    </div>
  );

  return (
    <div className={`${animateStyles.screen} ${styles.root}`} data-testid="animate-phone" data-fold={fold.state} data-stack={phoneStack}>
      <header className={styles.top}>
        {close && <IconButton icon={IconClose} label="Close the animation editor" testId="animate-close" tooltip={false} onClick={close} />}
        <div className={styles.undoSlot} data-testid="animate-phone-undo-slot">
          <AnimateHistorySlot />
        </div>
        <AnimateExportButton />
      </header>
      {phoneStack === 'dock-top' ? (
        <>
          {dockView}
          <Picture />
        </>
      ) : (
        <>
          <Picture />
          {dockView}
        </>
      )}
      <FoldPill shown={fold.state === 'folded'} onPointerDown={fold.onPillDown} onUnfold={fold.unfold} />
      {pathEditor && PathEditor && <PathEditor layout="phone" />}
    </div>
  );
}
