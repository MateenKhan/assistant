import { IconButton } from '../host/button';
import { NumberField } from '../host/fields';
import { IconObjects, Svg, type IconProps } from '../host/icons';
import type { EventKind, KindSettingsProps } from '../host/event-list';
import { LOOK_KEYS, LOOK_SLIDER_MAX, LOOK_SLIDER_MIN, LOOK_SLIDER_UNCHANGED } from '../look/look';
import { OVERLAY_ROWS, overlayRow } from '../overlays/overlay-rows';
import styles from '../sheets/sheets-view.module.css';
import { DEFAULT_TEXT_ITEM } from '../text/text-item';
import { IconColour } from '../tools/ToolIcons';
import { IconTitleCard } from '../ui/CuttingRoomIcons';
import { DEFAULT_OVERLAY_ID, DEFAULT_SHOWN_SECONDS, EDITOR_KIND, SETTING } from './listed-film';

const SHOWN_MAX_SECONDS = 600;
const SECONDS_DECIMALS = 3;
const NO_SECONDS = 0;

const LOOK_WORDS: Readonly<Record<(typeof LOOK_KEYS)[number], string>> = { brightness: 'Brightness', contrast: 'Contrast', saturation: 'Saturation', warmth: 'Warmth' };

export const IconFlash = (p: IconProps) => (
  <Svg {...p}>
    <path d="M9 1.8 3.8 9h4l-1 5.2L12.2 7h-4z" />
  </Svg>
);

function SecondsSetting({ settings, onSettings, testId }: Readonly<KindSettingsProps>): JSX.Element {
  return (
    <NumberField
      field={`${testId}-seconds`}
      testid={`${testId}-seconds`}
      label="Shown for, seconds"
      value={Number(settings[SETTING.seconds] ?? DEFAULT_SHOWN_SECONDS)}
      min={NO_SECONDS}
      max={SHOWN_MAX_SECONDS}
      maxDecimals={SECONDS_DECIMALS}
      unitless
      compact
      suffix="s"
      onCommit={(seconds) => onSettings({ ...settings, [SETTING.seconds]: String(seconds) })}
    />
  );
}

function TextSetting(props: Readonly<KindSettingsProps>): JSX.Element {
  const { settings, onSettings, testId } = props;
  return (
    <>
      <input className={styles.words} data-testid={`${testId}-words`} aria-label="Words" value={settings[SETTING.words] ?? ''} onChange={(event) => onSettings({ ...settings, [SETTING.words]: event.target.value })} />
      <SecondsSetting {...props} />
    </>
  );
}

function OverlaySetting(props: Readonly<KindSettingsProps>): JSX.Element {
  const { settings, onSettings, testId } = props;
  const id = settings[SETTING.overlay] ?? DEFAULT_OVERLAY_ID;
  const at = OVERLAY_ROWS.findIndex((row) => row.id === id);
  const next = OVERLAY_ROWS[(at + 1) % OVERLAY_ROWS.length];
  return (
    <>
      <IconButton icon={IconObjects} label={`Overlay: ${overlayRow(id)?.name ?? id}. Press for ${next.name}`} testId={`${testId}-overlay`} side="top" hitPad data={{ 'data-overlay': id }} onClick={() => onSettings({ ...settings, [SETTING.overlay]: next.id })} />
      <SecondsSetting {...props} />
    </>
  );
}

function LookSetting({ settings, onSettings, testId }: Readonly<KindSettingsProps>): JSX.Element {
  return (
    <>
      {LOOK_KEYS.map((key) => (
        <NumberField
          key={key}
          field={`${testId}-${key}`}
          testid={`${testId}-${key}`}
          label={LOOK_WORDS[key]}
          value={Number(settings[key] ?? LOOK_SLIDER_UNCHANGED)}
          min={LOOK_SLIDER_MIN}
          max={LOOK_SLIDER_MAX}
          maxDecimals={0}
          allowNegative
          unitless
          compact
          onCommit={(value) => onSettings({ ...settings, [key]: String(value) })}
        />
      ))}
    </>
  );
}

export const EDITOR_EVENT_KINDS: readonly EventKind[] = [
  { id: EDITOR_KIND.text, icon: IconTitleCard, label: 'a text appears', defaults: { [SETTING.words]: DEFAULT_TEXT_ITEM.words, [SETTING.seconds]: String(DEFAULT_SHOWN_SECONDS) }, Settings: TextSetting },
  { id: EDITOR_KIND.look, icon: IconColour, label: 'the colour look switches', defaults: {}, Settings: LookSetting },
  { id: EDITOR_KIND.overlay, icon: IconObjects, label: 'an overlay appears', defaults: { [SETTING.overlay]: DEFAULT_OVERLAY_ID, [SETTING.seconds]: String(DEFAULT_SHOWN_SECONDS) }, Settings: OverlaySetting },
  { id: EDITOR_KIND.flash, icon: IconFlash, label: 'a white flash, no transition', defaults: {} },
];
