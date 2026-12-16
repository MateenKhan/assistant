import {
  DimensionInput,
  evaluateExpression,
  isParsableDimension,
  isPlainDimension,
  parseDimensionToMm,
  toMm,
  Unit,
} from '@jugaaadi/advance-scroll-input';
import { memo, type PointerEvent as ReactPointerEvent, useCallback, useEffect, useRef, useState } from 'react';
import '@jugaaadi/advance-scroll-input/styles.css';
import styles from '../styles/kit.module.css';
import { followTouchTap, isFingerPress } from '../ui/touch-tap';
import { settledCommitMm } from '../units/commit';
import { detentFor } from '../units/detent';
import { useDisplayUnit } from '../units/store';
import { formatMm, type Measure, toMm as mmFromDisplay, toDisplay, trim, UNITS, type UnitId, unitOfMeasure } from '../units/units';
import { updatePreview } from '../viewer/preview-session';
import { scrubAnchorAttributes, useScrubFade } from '../viewer/use-scrub-fade-effect';
import { type ClampNoteEvent, type ClampNoteState, clampNoteInitial, clampNoteNext, refusalIsVisible } from './clamp-note-state';
import { FieldUnitFrame } from './field-unit/FieldUnitFrame';
import { keepFocusSelection } from './keep-focus-selection';
import { useScrubReseed } from './scrub-reseed';
import { markWheelTakesPressAtOnce, useWheelHold } from './wheel-hold';

function leaveFingerDragToTheScroller(event: ReactPointerEvent<HTMLDivElement>): void {
  const target = event.target;
  if (!(target instanceof HTMLInputElement) || target === document.activeElement) return;
  event.stopPropagation();
  followTouchTap(event, () => {
    target.focus();
    target.select();
  });
}

type Props = {
  field: string;
  errorAliases?: string[];
  testid: string;
  label: string;
  value: number;
  min: number;
  max: number;
  onCommit: (value: number, askedMm?: number, typed?: boolean) => void;
  onScrubStart?: () => void;
  onScrubEnd?: () => void;
  clampSaidElsewhere?: boolean;
  suffix?: string;
  unitless?: boolean;
  measure?: Measure;
  material?: boolean;
  compact?: boolean;
  inScrollPane?: boolean;
  maxDecimals?: number;
  snapToStep?: boolean;
  stepMm?: number;
  pixelsPerTick?: number;
  allowNegative?: boolean;
  strictBounds?: boolean;
  disabled?: boolean;
};

const GUARD_PAIR_MM = 1e-5;

const LIB_UNIT: Record<UnitId, Unit> = {
  mm: Unit.MM,
  cm: Unit.CM,
  m: Unit.M,
  in: Unit.INCH,
  ft: Unit.FEET,
};

function resolveError(text: string, unit: Unit, range: StrictRange | null): string | null {
  const trimmed = text.trim();
  if (trimmed === '') return 'Enter a number.';
  if (isPlainDimension(trimmed)) {
    if (!isParsableDimension(trimmed)) return `“${text}” is not a number.`;
    return range ? outOfRange(parseDimensionToMm(trimmed, unit), range) : null;
  }
  const result = evaluateExpression(trimmed, { displayUnit: unit });
  if (!result.ok) return result.error ?? `“${text}” is not a number.`;
  return range && result.value !== undefined ? outOfRange(toMm(result.value, unit), range) : null;
}

type StrictRange = {
  min: number;
  max: number;
  tooHigh: string;
  tooLow: string;
};

function outOfRange(mm: number, range: StrictRange): string | null {
  if (!Number.isFinite(mm)) return null;
  const slack = 1e-6;
  if (mm > range.max + slack) return range.tooHigh;
  if (mm < range.min - slack) return range.tooLow;
  return null;
}

function shownSuffixOf(suffix: string | undefined, unitLabel: string): string {
  return suffix ?? unitLabel;
}

function strictRangeOf(enforcedMin: number, max: number, unit: UnitId, u: string): StrictRange {
  const most = `${formatMm(max, unit)} ${u}`;
  const least = `${formatMm(enforcedMin, unit)} ${u}`;
  return {
    min: enforcedMin,
    max,
    tooHigh: `Too large — the most this can be is ${most}, the least ${least}. Nothing was changed.`,
    tooLow: `Too small — the least this can be is ${least}, the most ${most}. Nothing was changed.`,
  };
}

function unitlessField(unitless: boolean | undefined, suffix: string | undefined): boolean {
  return unitless ?? (suffix !== undefined && suffix !== '');
}

function fieldClassName(compact: boolean, fading: boolean, inScrollPane: boolean): string {
  return [compact ? styles.fieldCompact : styles.field, fading ? styles.scrubFadeExempt : '', inScrollPane ? '' : styles.fingerScrubs]
    .filter(Boolean)
    .join(' ');
}

function NumberFieldImpl({
  field,
  errorAliases,
  testid,
  label,
  value,
  min,
  max,
  onCommit,
  onScrubStart,
  onScrubEnd,
  clampSaidElsewhere,
  suffix,
  unitless,
  measure: declared = 'length',
  material = false,
  compact = false,
  inScrollPane = true,
  maxDecimals,
  snapToStep,
  stepMm,
  pixelsPerTick,
  allowNegative = false,
  strictBounds = false,
  disabled = false,
}: Readonly<Props>) {
  const displayUnit = useDisplayUnit();

  const measure: Measure = material ? 'thickness' : declared;
  const isUnitless = unitlessField(unitless, suffix);
  const unit: UnitId = isUnitless ? 'mm' : unitOfMeasure(measure, displayUnit);
  const spec = UNITS[unit];
  const libUnit = LIB_UNIT[unit];

  const [raw, setRaw] = useState<string | null>(null);
  const [clampNote, setClampNote] = useState<string | null>(null);
  const [rejected, setRejected] = useState<string | null>(null);
  const typing = useRef(false);
  const scrubFade = useScrubFade();
  const clampedThisCommit = useRef<string | null>(null);
  const guardClampedThisCommit = useRef<{ askedMm: number; keptMm: number } | null>(null);
  const scrubReseed = useScrubReseed();
  const wheelHold = useWheelHold();
  const holdFingerOnWheel = wheelHold.holdFingerOnWheel;
  const onFingerDown = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>): void => {
      if (!isFingerPress(event) || holdFingerOnWheel(event)) return;
      leaveFingerDragToTheScroller(event);
    },
    [holdFingerOnWheel],
  );
  const reseed = scrubReseed.reseed;
  useEffect(() => {
    if (reseed > 0) onScrubEnd?.();
  }, [reseed]);

  const noteMachine = useRef<ClampNoteState>(clampNoteInitial(value));
  const stepNote = useCallback((event: ClampNoteEvent): ClampNoteState => {
    noteMachine.current = clampNoteNext(noteMachine.current, event);
    setClampNote(noteMachine.current.note);
    return noteMachine.current;
  }, []);

  useEffect(() => {
    if (value === noteMachine.current.committed) return;
    const asked = noteMachine.current.committed;
    setRaw(null);
    setRejected(null);
    const shown = (mm: number): string => trim(toDisplay(mm, unit), decimals);
    const settled = shown(value) === shown(asked) ? null : `The design settled at ${shown(value)} ${shownSuffix || spec.label}.`;
    stepNote({ kind: 'model', value, settled });
  }, [value]);

  useEffect(() => {
    setRaw(null);
    noteMachine.current = clampNoteInitial(value);
    setClampNote(null);
    setRejected(null);
    clampedThisCommit.current = null;
    guardClampedThisCommit.current = null;
  }, [displayUnit]);

  const enforcedMin = allowNegative ? min : Math.max(min, 0);
  const minDisplay = toDisplay(enforcedMin, unit);
  const maxDisplay = toDisplay(max, unit);
  const shownSuffix = shownSuffixOf(suffix, spec.label);
  const detent = detentFor({ unit, value, stepMm, unitless: isUnitless, maxDecimals });
  const { wholeUnitStep } = detent;
  const snapping = snapToStep ?? wholeUnitStep !== null;
  const { step, decimals } = detent;

  const strictRange = strictBounds ? strictRangeOf(enforcedMin, max, unit, shownSuffix || spec.label) : null;

  const error = (raw === null ? null : resolveError(raw, libUnit, null)) ?? rejected;

  return (
    <div
      className={fieldClassName(compact, scrubFade.fading, inScrollPane)}
      {...scrubAnchorAttributes(scrubFade)}
      data-testid={strictRange ? `bound-${field}` : undefined}
      data-min={strictRange ? String(enforcedMin) : undefined}
      data-max={strictRange ? String(max) : undefined}
      data-disabled={disabled ? 'true' : undefined}
      ref={wheelHold.ref}
      onPointerDownCapture={disabled ? undefined : inScrollPane ? onFingerDown : markWheelTakesPressAtOnce}
    >
      {!compact && (
        <label className={styles.fieldLabel} htmlFor={`input-${testid}`}>
          {label}
        </label>
      )}
      <FieldUnitFrame unit={shownSuffix} unitTag={measure === 'thickness' ? unit : undefined}>
        <DimensionInput
          key={reseed}
          id={`input-${testid}`}
          data-testid={testid}
          aria-label={label}
          valueMm={value}
          disabled={disabled}
          unit={libUnit}
          min={minDisplay}
          max={maxDisplay}
          step={step}
          pixelsPerTick={pixelsPerTick}
          allowNegative={allowNegative}
          displayDecimals={decimals}
          format={(v) => {
            if (v === '' || v === undefined || v === null) return '';
            const n = typeof v === 'number' ? v : Number.parseFloat(v);
            return Number.isFinite(n) ? trim(n, decimals) : String(v);
          }}
          hideUnitSuffix
          formula
          enableKeyboardStep
          enableWheel={false}
          selectOnFocus
          onFocus={keepFocusSelection}
          hideRoller={false}
          showRevert={false}
          validate={strictRange ? (v: number) => outOfRange(toMm(v, libUnit), strictRange) ?? true : undefined}
          inputClassName={error ? `${styles.input} ${styles.inputError}` : styles.input}
          onInput={(text) => {
            typing.current = true;
            setRaw(text);
            setRejected(null);
          }}
          onParseError={(text) => {
            setRejected(resolveError(text, libUnit, strictRange) ?? `“${text}” is not a number.`);
          }}
          onChangeMm={(mm) => {
            // keep: measured and rejected: No-op guard before the snap: a blur re-emits the on-screen value, and snapping first turned focus-then-blur on 914.4 into an edit to 914 (measured).
            if (settledCommitMm(mm, value, min, max, unit, decimals) === null) return;
            const snapped = snapping && !typing.current && step > 0 ? Math.round(mm / spec.mmPer / step) * step * spec.mmPer : mm;
            const settled = settledCommitMm(snapped, value, min, max, unit, decimals);
            if (settled === null) return;
            stepNote({ kind: 'push', committed: settled });
            const guard = guardClampedThisCommit.current;
            guardClampedThisCommit.current = null;
            const typed = typing.current;
            updatePreview(() =>
              onCommit(settled, guard !== null && Math.abs(guard.keptMm - settled) <= GUARD_PAIR_MM ? guard.askedMm : undefined, typed),
            );
          }}
          onClamp={(clamped, asked) => {
            if (!refusalIsVisible(asked, clamped, decimals)) return;
            guardClampedThisCommit.current = {
              askedMm: mmFromDisplay(asked, unit),
              keptMm: mmFromDisplay(clamped, unit),
            };
            if (clampSaidElsewhere) return;
            const u = shownSuffix || spec.label;
            clampedThisCommit.current = strictBounds
              ? `Stopped at ${trim(clamped, decimals)} ${u} — there is no room past ` +
                `${formatMm(enforcedMin, unit)}–${formatMm(max, unit)} ${u} here.`
              : `Clamped to ${trim(clamped, decimals)} ${u} — allowed range is ` +
                `${formatMm(enforcedMin, unit)}–${formatMm(max, unit)} ${u}.`;
          }}
          onCommitMm={() => {
            stepNote({
              kind: 'commit',
              committed: noteMachine.current.committed,
              refusal: clampedThisCommit.current,
            });
            clampedThisCommit.current = null;
            typing.current = false;
            setRaw(null);
          }}
          onScrubStart={(meta) => {
            scrubReseed.onScrubStart(meta.target);
            scrubFade.onScrubStart(meta.target);
            onScrubStart?.();
          }}
          onDraggingChange={(dragging) => scrubReseed.onDraggingChange(dragging)}
          onScrub={(meta) => scrubFade.onScrub(meta.dy)}
          onScrubEnd={() => {
            scrubFade.onScrubEnd();
            scrubReseed.onScrubEnd();
            onScrubEnd?.();
          }}
        />
      </FieldUnitFrame>
      {error && (
        <>
          <span data-testid={`error-${field}`} role="alert" className={styles.error}>
            {error}
          </span>
          {errorAliases?.map((alias) => (
            <span key={alias} data-testid={`error-${alias}`} className={styles.visuallyHidden}>
              {error}
            </span>
          ))}
        </>
      )}
      {!error && clampNote && (
        <output data-testid={`clamp-note-${field}`} className={styles.note}>
          {clampNote}
        </output>
      )}
    </div>
  );
}

// keep: measured and rejected: onCommit is excluded from the comparison: callers pass a fresh arrow each render over a stable zustand setter; without the memo a keystroke cost ~600 ms.
export const NumberField = memo(NumberFieldImpl, (prev, next) => {
  return (
    prev.value === next.value &&
    prev.min === next.min &&
    prev.max === next.max &&
    prev.field === next.field &&
    prev.testid === next.testid &&
    prev.label === next.label &&
    prev.suffix === next.suffix &&
    prev.unitless === next.unitless &&
    prev.measure === next.measure &&
    prev.material === next.material &&
    prev.compact === next.compact &&
    prev.inScrollPane === next.inScrollPane &&
    prev.stepMm === next.stepMm &&
    prev.pixelsPerTick === next.pixelsPerTick &&
    prev.allowNegative === next.allowNegative &&
    prev.strictBounds === next.strictBounds &&
    prev.disabled === next.disabled &&
    String(prev.errorAliases) === String(next.errorAliases) &&
    prev.onCommit === next.onCommit
  );
});
