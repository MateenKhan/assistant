import { useMemo, useState } from 'react';
import { IconButton } from '../../components/IconButton';
import { IconList, type IconProps, IconRetry } from '../../components/EditorIcons';
import { IconExport, IconImport, IconRename, IconSelect, IconSpeak } from '../../components/PanelIcons';
import { usePhoneLayout } from '../../components/tree/coarse-pointer';
import { type MotionUnit, type NamedRow, type TextItem, type TextKit, type TextMotion, textKit } from './host-port';
import { hasEntrance, toggledEntrance } from './motion/entrance-list';
import { LOOP_PERIOD_DEFAULT_MS, LOOP_PERIOD_MAX_MS, LOOP_PERIOD_MIN_MS, LOOP_ROWS } from './motion/loops';
import { type MotionParts, motionPartsOf, withMotionParts } from './motion/motion-parts';
import styles from './motion-picker.module.css';
import { NoneMotionTile } from './NoneMotionTile';
import { QuickMotionTile } from './QuickMotionTile';
import { type Section, SectionPicker } from './SectionPicker';
import { PERCENT, SECONDS_FROM_MS, SliderRow, type SliderUnit } from './SliderRow';

const SAMPLE_WORDS = 'Abc';
const NONE_NAME = 'None';

const UNIT_SEGMENTS: readonly {
  readonly unit: MotionUnit;
  readonly caption: string;
  readonly label: string;
  readonly icon: (props: IconProps) => JSX.Element;
}[] = [
  { unit: 'letter', caption: 'Letters', label: 'Moves letter by letter', icon: IconRename },
  { unit: 'word', caption: 'Words', label: 'Moves word by word', icon: IconList },
  { unit: 'whole', caption: 'Whole', label: 'Moves all at once', icon: IconSelect },
  { unit: 'spoken', caption: 'Spoken', label: 'Moves word by word, as each is spoken', icon: IconSpeak },
];

type PartId = 'in' | 'out' | 'loop';

const MOTION_PARTS: readonly Section<PartId>[] = [
  { id: 'in', label: 'In', icon: IconImport },
  { id: 'out', label: 'Out', icon: IconExport },
  { id: 'loop', label: 'Loop', icon: IconRetry },
];

type PartTab = {
  readonly id: PartId;
  readonly name: string;
  readonly label: string;
  readonly tileKey: string;
  readonly groupKey: string;
  readonly rows: (kit: TextKit) => readonly NamedRow[];
  readonly noneId: (kit: TextKit) => string;
  readonly chosenId: (parts: MotionParts) => string;
  readonly isOn: (parts: MotionParts, id: string) => boolean;
  readonly choice: (parts: MotionParts, id: string) => Partial<MotionParts>;
  readonly sample: (kit: TextKit, id: string, parts: MotionParts) => Partial<TextMotion>;
};

const PART_TABS: readonly PartTab[] = [
  {
    id: 'in',
    name: 'In',
    label: 'In: how the text comes in',
    tileKey: 'entrance',
    groupKey: 'entrances',
    rows: (kit) => kit.entrances,
    noneId: (kit) => kit.noEntrance,
    chosenId: (parts) => parts.inId,
    isOn: (parts, id) => hasEntrance(parts.inId, id),
    choice: (parts, id) => ({ inId: toggledEntrance(parts.inId, id) }),
    sample: (kit, entrance, parts) => ({ entrance, when: 'in', durationMs: parts.inMs, addOn: kit.noAddOn }),
  },
  {
    id: 'out',
    name: 'Out',
    label: 'Out: how the text goes out',
    tileKey: 'exit',
    groupKey: 'exits',
    rows: (kit) => kit.entrances,
    noneId: (kit) => kit.noEntrance,
    chosenId: (parts) => parts.outId,
    isOn: (parts, id) => hasEntrance(parts.outId, id),
    choice: (parts, id) => ({ outId: toggledEntrance(parts.outId, id) }),
    sample: (kit, entrance, parts) => ({ entrance, when: 'out', durationMs: parts.outMs, addOn: kit.noAddOn }),
  },
  {
    id: 'loop',
    name: 'Loop',
    label: 'Loop: what the text keeps doing between coming in and going out',
    tileKey: 'add-on',
    groupKey: 'add-ons',
    rows: () => LOOP_ROWS,
    noneId: (kit) => kit.noAddOn,
    chosenId: (parts) => parts.loopId,
    isOn: (parts, id) => parts.loopId === id,
    choice: (_parts, loopId) => ({ loopId }),
    sample: (kit, addOn, parts) => ({
      entrance: kit.noEntrance,
      when: 'in',
      exit: kit.noEntrance,
      addOn,
      loopMs: parts.loopMs,
      loopPercent: parts.loopPercent,
    }),
  },
];

type Slider = {
  readonly testId: string;
  readonly caption: string;
  readonly unit: SliderUnit;
  readonly stored: number;
  readonly min: number;
  readonly max: number;
  readonly neutral: number;
  readonly onChange: (stored: number) => void;
};

type Props = {
  readonly prefix: string;
  readonly value: TextItem;
  readonly spoken: boolean;
  readonly onChange: (next: TextItem) => void;
};

export function MotionPicker({ prefix, value, spoken, onChange }: Readonly<Props>): JSX.Element {
  const kit = textKit();
  const phone = usePhoneLayout();
  const [tabId, setTabId] = useState<PartId>('in');
  const tab = PART_TABS.find((each) => each.id === tabId) ?? PART_TABS[0];
  const motion = value.motion ?? kit.defaultMotion;
  const { inId, inMs, outId, outMs, loopId, loopMs, loopPercent } = motionPartsOf(motion);
  const parts = useMemo(
    (): MotionParts => ({ inId, inMs, outId, outMs, loopId, loopMs, loopPercent }),
    [inId, inMs, outId, outMs, loopId, loopMs, loopPercent],
  );
  const pick = (patch: Partial<TextMotion>): void => onChange(kit.withMotion(value, patch));
  const choose = (choice: Partial<MotionParts>): void => onChange({ ...value, motion: withMotionParts(motion, choice) });
  const rows = tab.rows(kit);
  const sampleUnit = motion.unit === 'spoken' ? 'word' : motion.unit;
  const samples = useMemo(
    () =>
      rows.map(
        (row): TextItem => ({
          words: SAMPLE_WORDS,
          fontId: value.fontId,
          colour: value.colour,
          align: 'centre',
          motion: {
            ...kit.defaultMotion,
            unit: sampleUnit,
            intensityPercent: motion.intensityPercent,
            ...tab.sample(kit, row.id, parts),
          },
        }),
      ),
    [kit, rows, tab, parts, sampleUnit, motion.intensityPercent, value.fontId, value.colour],
  );
  const limits = kit.motionLimits;
  const length = (part: 'in' | 'out', stored: number, write: (ms: number) => Partial<MotionParts>): Slider => ({
    testId: `${prefix}-${part}-motion-length`,
    caption: 'Length',
    unit: SECONDS_FROM_MS,
    stored,
    min: limits.lengthMinMs,
    max: limits.lengthMaxMs,
    neutral: kit.defaultMotion.durationMs,
    onChange: (ms) => choose(write(ms)),
  });
  const strength: Slider = {
    testId: `${prefix}-motion-strength`,
    caption: 'Strength',
    unit: PERCENT,
    stored: motion.intensityPercent,
    min: 0,
    max: limits.strengthMaxPercent,
    neutral: kit.defaultMotion.intensityPercent,
    onChange: (intensityPercent) => pick({ intensityPercent }),
  };
  const sliders: Readonly<Record<PartId, readonly Slider[]>> = {
    in: [
      length('in', parts.inMs, (ms) => ({ inMs: ms })),
      {
        testId: `${prefix}-motion-delay`,
        caption: 'Delay',
        unit: SECONDS_FROM_MS,
        stored: motion.delayMs,
        min: 0,
        max: limits.delayMaxMs,
        neutral: kit.defaultMotion.delayMs,
        onChange: (delayMs) => pick({ delayMs }),
      },
      strength,
    ],
    out: [length('out', parts.outMs, (ms) => ({ outMs: ms })), strength],
    loop: [
      {
        testId: `${prefix}-loop-motion-period`,
        caption: 'Period',
        unit: SECONDS_FROM_MS,
        stored: parts.loopMs,
        min: LOOP_PERIOD_MIN_MS,
        max: LOOP_PERIOD_MAX_MS,
        neutral: LOOP_PERIOD_DEFAULT_MS,
        onChange: (ms) => choose({ loopMs: ms }),
      },
      {
        ...strength,
        testId: `${prefix}-loop-motion-strength`,
        stored: parts.loopPercent,
        onChange: (percent) => choose({ loopPercent: percent }),
      },
    ],
  };
  const chosenId = tab.chosenId(parts);
  const noneId = tab.noneId(kit);
  return (
    <div className={styles.picker} data-layout={phone ? 'phone' : 'desktop'} data-testid={`${prefix}-motion`}>
      <SectionPicker
        label="Animation part"
        level="child"
        testId={`${prefix}-motion-parts`}
        sections={MOTION_PARTS}
        value={tab.id}
        onChange={setTabId}
      >
        <div className={styles.grid} role="group" aria-label={tab.label} data-testid={`${prefix}-${tab.groupKey}`}>
          <NoneMotionTile
            name={NONE_NAME}
            testId={`${prefix}-${tab.tileKey}-${noneId}`}
            chosen={chosenId === noneId}
            onChoose={() => choose(tab.choice(parts, noneId))}
          />
          {rows.map((row, index) => (
            <QuickMotionTile
              key={`${tab.id}-${row.id}`}
              item={samples[index]}
              name={row.name}
              testId={`${prefix}-${tab.tileKey}-${row.id}`}
              chosen={tab.isOn(parts, row.id)}
              onChoose={() => choose(tab.choice(parts, row.id))}
            />
          ))}
        </div>
        {chosenId !== noneId && sliders[tab.id].map((slider) => <SliderRow key={slider.testId} {...slider} />)}
      </SectionPicker>
      <div className={styles.actions} data-testid={`${prefix}-motion-actions`}>
        <div className={styles.segments} role="group" aria-label="Moves by" data-testid={`${prefix}-motion-units`}>
          {UNIT_SEGMENTS.filter((segment) => spoken || segment.unit !== 'spoken').map((segment) => (
            <IconButton
              key={segment.unit}
              icon={segment.icon}
              caption={segment.caption}
              label={segment.label}
              pressed={motion.unit === segment.unit}
              testId={`${prefix}-motion-unit-${segment.unit}`}
              onClick={() => pick({ unit: segment.unit })}
            />
          ))}
        </div>
        <div className={`${styles.segments} ${styles.repeat}`}>
          <IconButton
            icon={IconRetry}
            caption="Repeat"
            label="Repeat the animation"
            pressed={motion.repeat}
            testId={`${prefix}-motion-repeat`}
            onClick={() => pick({ repeat: !motion.repeat })}
          />
        </div>
      </div>
    </div>
  );
}
