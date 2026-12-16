import { textParts } from './host-port';
import styles from './text.module.css';
import { useTextInput } from './use-text-input';

export default function TextPresetsOptions(): JSX.Element {
  const tools = useTextInput();
  const { PresetsSheet } = textParts();
  return (
    <div className={styles.panel} data-testid="animate-text-presets-options">
      {tools.selected.kind === 'text' ? (
        <PresetsSheet {...tools} />
      ) : (
        <p className={styles.hint}>Pick a text, caption or overlay on the timeline to apply or save a text style or animation.</p>
      )}
    </div>
  );
}
