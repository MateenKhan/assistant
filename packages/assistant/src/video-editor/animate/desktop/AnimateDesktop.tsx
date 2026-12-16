import { type CSSProperties, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { IconButton } from '../../components/IconButton';
import { IconChevronDown, IconChevronUp } from '../../components/EditorIcons';
import { ComposerRecordButton } from '../../packages/composer';
import { Timeline as AnimateTimeline, TimelineToolbar as AnimateToolbar } from '../../packages/timeline';
import { usePaneSize } from '../../packages/video-editor';
import styles from '../animate-view.module.css';
import { patchAnimate, useAnimate } from '../animate-store';
import { animateSurface } from '../animate-surface';
import { toolPicked } from '../composer-host';
import { openingToolOf } from '../media/media-tool-id';
import { requestOpeningMediaView } from '../media/media-view-request';
import { onToolRequest } from '../tracks/tool-request';
import { filterToolsForWorkspace } from '../tools/workspace-filter';
import { COMPOSER_TOOL_ID, useComposing } from '../use-composing';
import { AnimateToolGrid } from './AnimateToolGrid';
import { AnimateToolOptions } from './AnimateToolOptions';
import { SplitHandle } from './SplitHandle';
import { keyOf } from '../../cutting-room/storage/storage-keys';

const TOOL_KEY = 'animate-desk-tool';
const FOLDED_KEY = 'animate-desk-folded';
const FOLDED_MARK = 'yes';
const LEFT_WIDTH_PX = 300;
const LEFT_MIN_PX = 200;
const LEFT_SHARE_LEAST = 0.2;
const LEFT_SHARE_MOST = 0.7;
const PREVIEW_MIN_PX = 300;
const TOOLS_HEIGHT_PX = 200;
const TOOLS_MIN_PX = 72;
const OPTIONS_MIN_PX = 160;
const TOOLS_SHARE_MOST = 0.4;
const TIMELINE_SHARE_MOST = 0.48;
const TIMELINE_HEIGHT_PX = 296;
const TIMELINE_MIN_PX = 140;
const PREVIEW_MIN_HEIGHT_PX = 200;
const TIMELINE_SLACK_PX = 24;
function toolsHeightOf(left: HTMLElement | null): number | null {
  const buttons = left?.firstElementChild?.firstElementChild;
  if (!left || !(buttons instanceof HTMLElement)) return null;
  return Math.min(buttons.offsetHeight, Math.round(left.clientHeight * TOOLS_SHARE_MOST));
}

function lanesOf(bottom: HTMLElement | null): Element | null {
  return bottom?.querySelector('[data-testid="animate-timeline"]')?.firstElementChild ?? null;
}

function contentHeightOf(bottom: HTMLElement | null): number | null {
  const toolbar = bottom?.firstElementChild;
  const lanes = bottom?.querySelector('[data-testid="animate-timeline"]')?.firstElementChild;
  if (!(toolbar instanceof HTMLElement) || !(lanes instanceof HTMLElement)) return null;
  const screen = bottom?.parentElement?.clientHeight ?? Number.POSITIVE_INFINITY;
  return Math.min(toolbar.offsetHeight + lanes.offsetHeight + TIMELINE_SLACK_PX, Math.round(screen * TIMELINE_SHARE_MOST));
}

function storedTool(): string {
  try {
    return localStorage.getItem(keyOf(TOOL_KEY)) ?? '';
  } catch {
    return '';
  }
}

function openingTool(): string {
  const opening = openingToolOf(
    animateSurface().rows.map((row) => row.id),
    storedTool(),
  );
  if (opening.view) requestOpeningMediaView(opening.view);
  return opening.tool;
}

function rememberTool(id: string): void {
  try {
    localStorage.setItem(keyOf(TOOL_KEY), id);
  } catch {
    return;
  }
}

function storedFold(): boolean {
  try {
    return localStorage.getItem(keyOf(FOLDED_KEY)) === FOLDED_MARK;
  } catch {
    return false;
  }
}

function rememberFold(folded: boolean): void {
  try {
    if (folded) localStorage.setItem(keyOf(FOLDED_KEY), FOLDED_MARK);
    else localStorage.removeItem(keyOf(FOLDED_KEY));
  } catch {
    return;
  }
}

function FoldButton({ folded, onToggle }: { readonly folded: boolean; readonly onToggle: () => void }): JSX.Element {
  return (
    <IconButton
      icon={folded ? IconChevronUp : IconChevronDown}
      label={
        folded
          ? 'Unfold the editor: bring back the tools and the timeline'
          : 'Fold the editor to a strip: keep only the picture and the play bar'
      }
      testId="animate-desk-fold"
      pressed={folded}
      onClick={onToggle}
    />
  );
}

export function AnimateDesktop(): JSX.Element {
  const body = useRef<HTMLDivElement>(null);
  const upper = useRef<HTMLDivElement>(null);
  const left = useRef<HTMLDivElement>(null);
  const bottom = useRef<HTMLDivElement>(null);
  const timelineLanes = useCallback(() => lanesOf(bottom.current), []);
  const toolButtons = useCallback(() => left.current, []);
  const toolsFitPx = useCallback(() => toolsHeightOf(left.current), []);
  const timelineFitPx = useCallback(() => contentHeightOf(bottom.current), []);
  const pathEditor = useAnimate((state) => state.pathEditor);
  const [toolId, setToolId] = useState(openingTool);
  const [wantsFold, setWantsFold] = useState(storedFold);
  const folded = wantsFold && !pathEditor;
  const toggleFold = useCallback(() => {
    setWantsFold((before) => {
      rememberFold(!before);
      return !before;
    });
  }, []);
  const deskOrder = useAnimate((state) => state.deskOrder);
  const deskStack = useAnimate((state) => state.deskStack);
  const [timelinePx, timelineHandle] = usePaneSize({
    storageKey: 'animate-desk-timeline',
    cssVar: '--an-desk-timeline',
    initialPx: TIMELINE_HEIGHT_PX,
    minPx: TIMELINE_MIN_PX,
    reservePx: PREVIEW_MIN_HEIGHT_PX,
    axis: 'y',
    grows: deskStack === 'timeline-top' ? 1 : -1,
    host: upper,
    fitPx: timelineFitPx,
    fitWatch: timelineLanes,
  });
  const [leftPx, leftHandle] = usePaneSize({
    storageKey: 'animate-desk-left',
    cssVar: '--an-desk-left',
    initialPx: LEFT_WIDTH_PX,
    minPx: LEFT_MIN_PX,
    reservePx: PREVIEW_MIN_PX,
    minShare: LEFT_SHARE_LEAST,
    maxShare: LEFT_SHARE_MOST,
    axis: 'x',
    grows: deskOrder === 'right-tools' ? -1 : 1,
    host: body,
  });
  const [toolsPx, toolsHandle] = usePaneSize({
    storageKey: 'animate-desk-tools-v2',
    cssVar: '--an-desk-tools',
    initialPx: TOOLS_HEIGHT_PX,
    minPx: TOOLS_MIN_PX,
    reservePx: OPTIONS_MIN_PX,
    axis: 'y',
    grows: 1,
    host: left,
    fitPx: toolsFitPx,
    fitWatch: toolButtons,
  });
  const { rows: allRows, Stage, PathEditor, scene } = animateSurface();
  const workspace = useAnimate((state) => state.workspace);
  const visibleRows = allRows.filter((row) => row.shownWhen?.() ?? true);
  const rows = filterToolsForWorkspace(visibleRows, workspace, scene);
  const row = rows.find((one) => one.id === toolId) ?? rows[0];
  const composerInUse = useComposing(row?.id === COMPOSER_TOOL_ID);
  const select = (id: string): void => {
    setToolId(id);
    toolPicked(id);
    rememberTool(id);
    if (useAnimate.getState().pick) patchAnimate({ pick: null });
  };
  const selectRef = useRef(select);
  selectRef.current = select;
  useEffect(() => onToolRequest((id) => selectRef.current(id)), []);
  const bodyLook = useMemo(() => ({ '--an-desk-timeline': `${timelinePx}px` }) as CSSProperties, [timelinePx]);
  const upperLook = useMemo(() => ({ '--an-desk-left': `${leftPx}px` }) as CSSProperties, [leftPx]);
  const leftLook = useMemo(() => ({ '--an-desk-tools': `${toolsPx}px` }) as CSSProperties, [toolsPx]);
  const leftPane = pathEditor && PathEditor ? (
    <div className={styles.deskLeft}>
      <PathEditor />
    </div>
  ) : (
    <div ref={left} className={styles.deskLeft} style={leftLook}>
      <AnimateToolGrid rows={rows} selectedId={row?.id ?? ''} onSelect={select} />
      <SplitHandle name="tools" label="Resize the tools against their options" axis="y" sizePx={toolsPx} handle={toolsHandle} />
      <AnimateToolOptions row={row} />
    </div>
  );

  const bottomPane = (
    <div ref={bottom} className={styles.deskBottom}>
      <AnimateToolbar
        freeCameraButton={false}
        transportExtra={
          <>
            {composerInUse && <ComposerRecordButton />}
            <FoldButton folded={folded} onToggle={toggleFold} />
          </>
        }
      />
      <AnimateTimeline />
    </div>
  );

  const rightPane = (
    <div ref={upper} className={styles.deskRight} style={bodyLook} data-stack={deskStack}>
      {deskStack === 'timeline-top' ? (
        <>
          {bottomPane}
          {!folded && <SplitHandle name="timeline" label="Resize the timeline" axis="y" sizePx={timelinePx} handle={timelineHandle} />}
          <Stage />
        </>
      ) : (
        <>
          <Stage />
          {!folded && <SplitHandle name="timeline" label="Resize the timeline" axis="y" sizePx={timelinePx} handle={timelineHandle} />}
          {bottomPane}
        </>
      )}
    </div>
  );

  return (
    <div
      ref={body}
      className={styles.desk}
      style={upperLook}
      data-testid="animate-desktop"
      data-folded={folded ? 'true' : 'false'}
      data-order={deskOrder}
    >
      {deskOrder === 'right-tools' ? (
        <>
          {rightPane}
          {!folded && <SplitHandle name="left" label="Resize the tools column against the preview" axis="x" sizePx={leftPx} handle={leftHandle} />}
          {leftPane}
        </>
      ) : (
        <>
          {leftPane}
          {!folded && <SplitHandle name="left" label="Resize the tools column against the preview" axis="x" sizePx={leftPx} handle={leftHandle} />}
          {rightPane}
        </>
      )}
    </div>
  );
}
