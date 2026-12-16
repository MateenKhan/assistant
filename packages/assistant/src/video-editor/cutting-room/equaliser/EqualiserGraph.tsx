import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { IconButton } from '../host/button';
import { CURVE_HANDLE_STYLE, CurveGraph, CurveLineControl, INSET_LEFT_PX, POINT_REACH_PX, WHOLE_SHOT, curveGraphStyles, nearestIndex, plotBox, useCurveGesture, useGraphBox, type GraphBox, type GraphColumn, type GraphGuide, type GraphPoint } from '../host/curve-graph';
import { IconRetry } from '../host/icons';
import { levelReader, LEVEL_FFT_SIZE } from '../playback/sound-route';
import { onPlayhead } from '../ui/player';
import { MOST_DB, withPointAdded, withPointMoved, withPointRemoved, type Equaliser } from './equaliser';
import { dbY, eqLineControl, LEVEL_PITCH_COUNT, LEVEL_PITCHES, levelBins, levelPath, pitchX, readLevels, responseAt, responsePath, type LevelBins } from './eq-drawing';
import { pitchShare, responseDb, shareDb, sharePitch } from './eq-response';
import styles from './equaliser-view.module.css';

const SNAP_DISTANCE_PX = 12;
const ARROW_STEP_SHARE = 0.02;
const START_PITCH_HZ = 1000;
const DB_STEP = 0.1;
const KILO = 1000;
const GUIDE_DBS: readonly { readonly db: number; readonly testId: string }[] = [
  { db: MOST_DB, testId: 'equaliser-axis-top' },
  { db: 0, testId: 'equaliser-axis-zero' },
  { db: -MOST_DB, testId: 'equaliser-axis-foot' },
];
const PITCH_GUIDES: readonly number[] = [60, 250, 1000, 4000, 12_000];

function dbWords(db: number): string {
  if (db > 0) return `+${db} dB`;
  if (db < 0) return `−${-db} dB`;
  return '0 dB';
}

function pitchWords(hz: number): string {
  return hz >= KILO ? `${hz / KILO}k` : String(hz);
}

function roundedDb(db: number): number {
  return Math.round(db / DB_STEP) * DB_STEP;
}

type LevelProps = { readonly itemId: string; readonly box: GraphBox };

function LevelLine({ itemId, box }: LevelProps): JSX.Element {
  const pathRef = useRef<SVGPathElement>(null);
  const boxRef = useRef(box);
  boxRef.current = box;
  useEffect(() => {
    const spectrum = new Float32Array(LEVEL_FFT_SIZE / 2);
    const levels = new Float32Array(LEVEL_PITCH_COUNT);
    let bins: LevelBins | null = null;
    let binsRate = 0;
    return onPlayhead((_, playing) => {
      const reader = levelReader(itemId);
      const path = pathRef.current;
      if (!reader || !path || !playing) return;
      if (!bins || binsRate !== reader.sampleRate) {
        bins = levelBins(reader.sampleRate, LEVEL_FFT_SIZE, LEVEL_PITCHES);
        binsRate = reader.sampleRate;
      }
      reader.analyser.getFloatFrequencyData(spectrum);
      readLevels(spectrum, bins, levels);
      path.setAttribute('d', levelPath(levels, boxRef.current));
      path.setAttribute('data-levels', Array.from(levels, (db) => db.toFixed(1)).join(','));
    });
  }, [itemId]);
  return <path ref={pathRef} className={styles.level} data-testid="equaliser-level" data-pitches={LEVEL_PITCHES.map((hz) => hz.toFixed(1)).join(',')} />;
}

type Props = {
  readonly itemId: string;
  readonly equaliser: Equaliser;
  readonly onChange: (next: Equaliser) => void;
  readonly onReset: () => void;
  readonly above?: ReactNode;
  readonly children: ReactNode;
};

export function EqualiserGraph({ itemId, equaliser, onChange, onReset, above, children }: Props): JSX.Element {
  const graphRef = useRef<HTMLDivElement>(null);
  const frame = useGraphBox(graphRef);
  const box = useMemo(() => plotBox(frame), [frame]);
  const [lineShare, setLineShare] = useState(() => pitchShare(START_PITCH_HZ));
  const linePx = lineShare * box.width;
  const onPoint = nearestIndex(equaliser.points.length, (index) => Math.abs(pitchX(box, equaliser.points[index].hz) - linePx), SNAP_DISTANCE_PX);
  const control = eqLineControl(equaliser, lineShare, onPoint);
  const gesture = useCurveGesture({
    view: () => WHOLE_SHOT,
    setView: () => undefined,
    linePx: () => linePx,
    pointAt: (x, y) => nearestIndex(equaliser.points.length, (index) => Math.hypot(pitchX(box, equaliser.points[index].hz) - x, dbY(box, equaliser.points[index].db) - y), POINT_REACH_PX),
    lineStart: () => undefined,
    lineMove: setLineShare,
    lineEnd: () => undefined,
    pointStart: () => undefined,
    pointMove: (index, share, heightShare) => onChange(withPointMoved(equaliser, index, { hz: Math.round(sharePitch(share)), db: roundedDb(shareDb(heightShare)) })),
    pointEnd: () => undefined,
  });
  const act = (): void => {
    if (control.kind === 'add') {
      const hz = Math.round(sharePitch(lineShare));
      onChange(withPointAdded(equaliser, { hz, db: roundedDb(Math.min(MOST_DB, Math.max(-MOST_DB, responseDb({ points: equaliser.points }, hz)))) }));
    } else if (control.kind === 'remove') onChange(withPointRemoved(equaliser, control.index));
  };
  const onGraphKey = (event: KeyboardEvent<HTMLDivElement>): void => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    const step = (event.key === 'ArrowLeft' ? -1 : 1) * ARROW_STEP_SHARE;
    setLineShare((share) => Math.min(1, Math.max(0, share + step)));
    event.preventDefault();
  };
  const points: GraphPoint[] = equaliser.points.map((point, index) => ({
    key: String(index),
    x: pitchX(box, point.hz),
    y: dbY(box, point.db),
    on: index === onPoint,
    shown: true,
    data: { 'data-hz': String(point.hz), 'data-db': point.db.toFixed(1) },
  }));
  const guides: GraphGuide[] = GUIDE_DBS.map(({ db, testId }) => ({ key: testId, y: dbY(box, db), label: dbWords(db), testId }));
  const columns: GraphColumn[] = PITCH_GUIDES.map((hz) => ({ key: String(hz), x: pitchX(box, hz), label: pitchWords(hz), testId: `equaliser-pitch-${hz}` }));
  return (
    <div className={`${curveGraphStyles.editor} ${styles.equaliser}`} data-testid="equaliser-editor" data-points={equaliser.points.length} data-sound={equaliser.sound ?? ''} data-effects={(equaliser.effects ?? []).map((effect) => effect.type).join(',')} style={CURVE_HANDLE_STYLE}>
      <CurveGraph
        testId="equaliser"
        graphRef={graphRef}
        frame={frame}
        box={box}
        label="Equaliser: drag a point up to boost or down to cut; arrows move the line along the pitch"
        valueNow={Number(lineShare.toFixed(3))}
        gesture={gesture}
        onKeyDown={onGraphKey}
        path={responsePath(equaliser, box)}
        pathData={{ 'data-response': responseAt(equaliser, LEVEL_PITCHES) }}
        points={points}
        guides={guides}
        columns={columns}
        lineData={{ 'data-hz': String(Math.round(sharePitch(lineShare))), 'data-on-key': String(onPoint ?? '') }}
        lineStyle={{ transform: `translateX(${INSET_LEFT_PX + linePx}px)` }}
        underlay={<LevelLine itemId={itemId} box={box} />}
      />
      <div className={styles.controls}>
        <CurveLineControl kind={control.kind} label={control.label} testId="equaliser-line-control" onAct={act} />
        <IconButton icon={IconRetry} label="Reset the sound to flat" testId="equaliser-reset" side="top" hitPad onClick={onReset} />
      </div>
      {above}
      {children}
    </div>
  );
}
