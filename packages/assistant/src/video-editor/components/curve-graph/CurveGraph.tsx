import { useEffect, useId, useState, type CSSProperties, type KeyboardEvent, type ReactNode, type RefObject } from 'react';
import { IconButton } from '../IconButton';
import { IconAdd } from '../EditorIcons';
import { IconDelete } from '../PanelIcons';
import { HANDLE_RADIUS_PX, HANDLE_STROKE_PX, INSET_LEFT_PX, INSET_RIGHT_PX, INSET_Y_PX, type GraphBox } from '../../curve-graph/graph-scale';
import type { CurveGesture } from './use-curve-gesture';
import styles from './curve-graph.module.css';

export { styles as curveGraphStyles };

export type GraphPoint = { readonly key: string; readonly x: number; readonly y: number; readonly on: boolean; readonly shown: boolean; readonly data: Readonly<Record<string, string>> };

export type GraphGuide = { readonly key: string; readonly y: number; readonly label: string; readonly testId: string };

export type GraphColumn = { readonly key: string; readonly x: number; readonly label: string; readonly testId: string };

export type LineControlKind = 'add' | 'remove' | 'none';

export const CURVE_HANDLE_STYLE = { '--curve-handle-stroke': `${HANDLE_STROKE_PX}px` } as CSSProperties;

const EMPTY_BOX: GraphBox = { width: 0, height: 0 };
const NO_COLUMNS: readonly GraphColumn[] = [];

export function useGraphBox(ref: RefObject<HTMLDivElement>): GraphBox {
  const [box, setBox] = useState(EMPTY_BOX);
  useEffect(() => {
    const element = ref.current;
    if (!element) return undefined;
    const observer = new ResizeObserver(() => setBox({ width: element.clientWidth, height: element.clientHeight }));
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref]);
  return box;
}

const HELD_TOUCH: AddEventListenerOptions = { passive: false };

function holdTouch(event: TouchEvent): void {
  if (event.cancelable) event.preventDefault();
}

function useHeldTouch(ref: RefObject<HTMLDivElement>): void {
  useEffect(() => {
    const element = ref.current;
    if (!element) return undefined;
    element.addEventListener('touchmove', holdTouch, HELD_TOUCH);
    return () => element.removeEventListener('touchmove', holdTouch, HELD_TOUCH);
  }, [ref]);
}

type GraphProps = {
  readonly testId: string;
  readonly graphRef: RefObject<HTMLDivElement>;
  readonly lineRef?: RefObject<HTMLDivElement>;
  readonly frame: GraphBox;
  readonly box: GraphBox;
  readonly label: string;
  readonly valueNow: number;
  readonly gesture: CurveGesture;
  readonly onKeyDown: (event: KeyboardEvent<HTMLDivElement>) => void;
  readonly path: string;
  readonly pathData?: Readonly<Record<string, string>>;
  readonly points: readonly GraphPoint[];
  readonly guides: readonly GraphGuide[];
  readonly columns?: readonly GraphColumn[];
  readonly lineData: Readonly<Record<string, string>>;
  readonly lineStyle?: CSSProperties;
  readonly underlay?: ReactNode;
};

export function CurveGraph({ testId, graphRef, lineRef, frame, box, label, valueNow, gesture, onKeyDown, path, pathData, points, guides, columns = NO_COLUMNS, lineData, lineStyle, underlay }: GraphProps): JSX.Element {
  const clipId = `${testId}-clip-${useId().split(':').join('')}`;
  useHeldTouch(graphRef);
  return (
    <div
      ref={graphRef}
      className={styles.graph}
      data-testid={`${testId}-graph`}
      tabIndex={0}
      role="slider"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={1}
      aria-valuenow={valueNow}
      onPointerDown={gesture.onPointerDown}
      onPointerMove={gesture.onPointerMove}
      onPointerUp={gesture.onPointerEnd}
      onPointerCancel={gesture.onPointerEnd}
      onWheel={gesture.onWheel}
      onKeyDown={onKeyDown}
    >
      <svg className={styles.plot} width={frame.width} height={frame.height} aria-hidden="true">
        <defs>
          <clipPath id={clipId}>
            <rect x={0} y={0} width={frame.width} height={frame.height} />
          </clipPath>
        </defs>
        <g clipPath={`url(#${clipId})`}>
          <g transform={`translate(${INSET_LEFT_PX} ${INSET_Y_PX})`}>
            {guides.map((guide) => (
              <line key={guide.key} className={styles.guide} x1={0} x2={box.width} y1={guide.y} y2={guide.y} />
            ))}
            {columns.map((column) => (
              <line key={column.key} className={styles.guide} x1={column.x} x2={column.x} y1={0} y2={box.height} />
            ))}
            {underlay}
            <path className={styles.curve} data-testid={`${testId}-path`} d={path} {...pathData} />
          </g>
        </g>
        <g transform={`translate(${INSET_LEFT_PX} ${INSET_Y_PX})`}>
          {points.map((point, index) => (
            <circle
              key={point.key}
              data-testid={`${testId}-key-${index}`}
              {...point.data}
              className={styles.point}
              data-on={point.on ? 'true' : 'false'}
              visibility={point.shown ? 'visible' : 'hidden'}
              cx={point.x}
              cy={point.y}
              r={HANDLE_RADIUS_PX}
            />
          ))}
        </g>
      </svg>
      <div className={styles.plotted} data-testid={`${testId}-plot`} aria-hidden="true" style={{ left: INSET_LEFT_PX, right: INSET_RIGHT_PX, top: INSET_Y_PX, bottom: INSET_Y_PX }} />
      {guides.map((guide) => (
        <span key={guide.key} data-testid={guide.testId} className={styles.axis} style={{ top: INSET_Y_PX + guide.y }}>
          {guide.label}
        </span>
      ))}
      {columns.map((column) => (
        <span key={column.key} data-testid={column.testId} className={styles.column} style={{ left: INSET_LEFT_PX + column.x, top: INSET_Y_PX + box.height }}>
          {column.label}
        </span>
      ))}
      <div ref={lineRef} className={styles.line} data-testid={`${testId}-line`} style={lineStyle} {...lineData} />
    </div>
  );
}

type ControlProps = { readonly kind: LineControlKind; readonly label: string; readonly testId: string; readonly onAct: () => void };

export function CurveLineControl({ kind, label, testId, onAct }: ControlProps): JSX.Element {
  return (
    <span className={styles.lineControl}>
      <IconButton icon={kind === 'remove' ? IconDelete : IconAdd} label={label} testId={testId} side="top" hitPad disabled={kind === 'none'} data={{ 'data-kind': kind }} onClick={onAct} />
    </span>
  );
}
