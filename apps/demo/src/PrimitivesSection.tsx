import { useState } from 'react';
import { ThemeScope } from '../../../packages/assistant/src/theme/ThemeScope';
import { Chip } from '../../../packages/assistant/src/ui/Chip';
import { Icon } from '../../../packages/assistant/src/ui/Icon';
import { IconButton } from '../../../packages/assistant/src/ui/IconButton';
import { ICON_NAMES } from '../../../packages/assistant/src/ui/icon-paths';
import { Picker } from '../../../packages/assistant/src/ui/Picker';
import { Toggle } from '../../../packages/assistant/src/ui/Toggle';

const LANGUAGES = ['TypeScript', 'Python', 'Go', 'Rust', 'Java', 'Kotlin', 'Swift'].map((name) => ({
  value: name.toLowerCase(),
  label: name,
}));

export function PrimitivesSection() {
  const [dark, setDark] = useState(false);
  const [muted, setMuted] = useState(false);
  const [aloud, setAloud] = useState(true);
  const [language, setLanguage] = useState<string | null>('typescript');
  const [chips, setChips] = useState(['notes.txt', 'plan.md']);

  return (
    <ThemeScope data-testid="primitives" mode={dark ? 'dark' : 'light'} className="demo-primitives">
      <section className="demo-primitives-panel" data-testid="primitives-panel" aria-label="Controls">
        <div className="demo-row">
          <span className="demo-row-name">Dark theme</span>
          <Toggle aria-label="Dark theme" data-testid="theme-dark" checked={dark} onChange={setDark} />
        </div>
        <div className="demo-row">
          <span className="demo-row-name">Buttons</span>
          <div className="demo-row-items">
            <IconButton icon="send" tone="accent" aria-label="Send" data-testid="demo-send" />
            <IconButton
              icon="mute"
              secondRole="danger"
              aria-label="Mute"
              data-testid="demo-mute"
              pressed={muted}
              onPress={() => setMuted(!muted)}
            />
            <IconButton
              icon="stop"
              aria-label="Stop"
              data-testid="demo-stop"
              disabledReason="Nothing is running"
            />
            <IconButton icon="crown" secondRole="waiting" aria-label="Upgrade" data-testid="demo-crown" />
            <IconButton icon="trash" tone="danger" aria-label="Delete" data-testid="demo-trash" />
          </div>
        </div>
        <div className="demo-row">
          <span className="demo-row-name">Chips</span>
          <div className="demo-row-items">
            {chips.map((chip) => (
              <Chip
                key={chip}
                label={chip}
                icon="file"
                data-testid={`demo-chip-${chip}`}
                onRemove={() => setChips(chips.filter((c) => c !== chip))}
              />
            ))}
            <Chip label="Read only" data-testid="demo-chip-fixed" />
          </div>
        </div>
        <div className="demo-row">
          <span className="demo-row-name">Picker</span>
          <Picker
            aria-label="Language"
            data-testid="demo-picker"
            options={LANGUAGES}
            value={language}
            onChange={setLanguage}
          />
        </div>
        <div className="demo-row">
          <span className="demo-row-name">Read aloud</span>
          <Toggle aria-label="Read aloud" data-testid="demo-aloud" checked={aloud} onChange={setAloud} />
        </div>
        <ul className="demo-icons" data-testid="demo-icons" aria-label="Icons">
          {ICON_NAMES.map((name) => (
            <li key={name} className="demo-icon" data-testid={`demo-icon-${name}`}>
              <Icon name={name} secondRole="accent" />
              <span>{name}</span>
            </li>
          ))}
        </ul>
      </section>
    </ThemeScope>
  );
}
