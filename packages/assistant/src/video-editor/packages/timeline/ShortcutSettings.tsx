import { useEffect, useRef, useState } from 'react';
import { readPresetFile } from '../preset-import/readers';
import {
  assignKey,
  comboOf,
  fixedOwner,
  listenFor,
  openShortcuts,
  removeKey,
  resetAction,
  resetAllShortcuts,
  SHORTCUT_ACTIONS,
  SHORTCUT_GROUPS,
  type ShortcutAction,
  shownCombo,
  takeLayout,
  useShortcuts,
} from './shortcut-map';
import styles from './shortcut-settings.module.css';

const LISTEN_CANCEL = 'Escape';

function useListening(setNote: (note: string | null) => void): void {
  const listening = useShortcuts((state) => state.listening);
  useEffect(() => {
    if (listening === null) return undefined;
    const take = (event: KeyboardEvent): void => {
      event.preventDefault();
      event.stopPropagation();
      if (event.key === LISTEN_CANCEL && !event.ctrlKey && !event.altKey && !event.shiftKey && !event.metaKey) {
        listenFor(null);
        setNote(null);
        return;
      }
      const combo = comboOf(event);
      if (combo === null) return;
      const fixed = fixedOwner(combo);
      if (fixed) {
        setNote(`${shownCombo(combo)} is ${fixed}, set by the browser. Pick another key.`);
        return;
      }
      const takenFrom = assignKey(listening, combo);
      listenFor(null);
      setNote(takenFrom ? `${shownCombo(combo)} moved here from “${takenFrom}”.` : null);
    };
    window.addEventListener('keydown', take, { capture: true });
    return () => window.removeEventListener('keydown', take, { capture: true });
  }, [listening, setNote]);
}

function ActionRow({ action, filter }: Readonly<{ action: ShortcutAction; filter: string }>): JSX.Element | null {
  const keys = useShortcuts((state) => state.keys[action.id] ?? []);
  const listening = useShortcuts((state) => state.listening === action.id);
  const changed = keys.join('|') !== action.defaults.join('|');
  const words = `${action.label} ${keys.join(' ')}`.toLowerCase();
  if (filter && !words.includes(filter)) return null;
  return (
    <li className={styles.row} data-testid={`shortcut-${action.id}`}>
      <span className={styles.name}>{action.label}</span>
      <span className={styles.keys}>
        {keys.length === 0 && !listening && <span className={styles.none}>No key</span>}
        {keys.map((combo) => (
          <span key={combo} className={styles.key}>
            <kbd>{shownCombo(combo)}</kbd>
            {!action.fixed && (
              <button
                type="button"
                className={styles.remove}
                aria-label={`Remove ${shownCombo(combo)} from ${action.label}`}
                onClick={() => removeKey(action.id, combo)}
              >
                ×
              </button>
            )}
          </span>
        ))}
        {listening && <span className={styles.listen}>Press the keys… (Esc to stop)</span>}
      </span>
      <span className={styles.actions}>
        {action.fixed ? (
          <span className={styles.none}>Set by the browser</span>
        ) : (
          <>
            <button
              type="button"
              className={styles.button}
              data-testid={`shortcut-add-${action.id}`}
              onClick={() => listenFor(listening ? null : action.id)}
            >
              {listening ? 'Stop' : 'Add key'}
            </button>
            {changed && (
              <button type="button" className={styles.button} onClick={() => resetAction(action.id)}>
                Default
              </button>
            )}
          </>
        )}
      </span>
    </li>
  );
}

async function importLayout(file: File): Promise<string> {
  const outcome = readPresetFile(file.name, await file.text());
  if (!outcome.ok) return outcome.problem;
  const { result } = outcome;
  if (!result.shortcuts) return `${file.name} holds ${result.app} ${result.what}, not keys: import it from a clip's Effects, Presets.`;
  const changed = takeLayout(result.shortcuts, result.unboundActions);
  const left = result.notes.length > 0 ? ` ${result.notes.join(' ')}` : '';
  return `${changed} commands now use the keys from this ${result.app} layout.${left}`;
}

export function ShortcutSettings(): JSX.Element | null {
  const open = useShortcuts((state) => state.open);
  const picker = useRef<HTMLInputElement>(null);
  const [filter, setFilter] = useState('');
  const [note, setNote] = useState<string | null>(null);
  useListening(setNote);
  if (!open) return null;
  const close = (): void => {
    openShortcuts(false);
    setNote(null);
  };
  const query = filter.trim().toLowerCase();
  return (
    <div className={styles.backdrop} data-claims-escape="" onPointerDown={(event) => event.target === event.currentTarget && close()}>
      <div className={styles.card} role="dialog" aria-modal="true" aria-labelledby="shortcut-title" data-testid="shortcut-settings">
        <header className={styles.head}>
          <h2 id="shortcut-title" className={styles.title}>
            Keyboard shortcuts
          </h2>
          <span className={styles.sub}>Adobe Premiere Pro defaults. Changes are kept in this browser.</span>
          <button type="button" className={styles.close} aria-label="Close keyboard shortcuts" onClick={close}>
            ×
          </button>
        </header>
        <input
          className={styles.search}
          type="search"
          placeholder="Search a command or a key"
          value={filter}
          onChange={(event) => setFilter(event.target.value)}
          aria-label="Search the shortcuts"
        />
        {note && (
          <p className={styles.note} role="status">
            {note}
          </p>
        )}
        <div className={styles.list}>
          {SHORTCUT_GROUPS.map((group) => (
            <section key={group}>
              <h3 className={styles.group}>{group}</h3>
              <ul className={styles.rows}>
                {SHORTCUT_ACTIONS.filter((action) => action.group === group).map((action) => (
                  <ActionRow key={action.id} action={action} filter={query} />
                ))}
              </ul>
            </section>
          ))}
        </div>
        <footer className={styles.foot}>
          <button
            type="button"
            className={styles.button}
            data-testid="shortcut-import"
            title="Your own Premiere layout is [Custom].kys in Documents\Adobe\Premiere Pro\<version>\Profile-<name>\Win"
            onClick={() => picker.current?.click()}
          >
            Import Premiere Pro keys (.kys)
          </button>
          <input
            ref={picker}
            type="file"
            accept=".kys"
            hidden
            data-testid="shortcut-import-file"
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = '';
              if (file) void importLayout(file).then(setNote);
            }}
          />
          <button
            type="button"
            className={styles.button}
            data-testid="shortcut-reset-all"
            onClick={() => {
              resetAllShortcuts();
              setNote('All keys are back to the Premiere Pro defaults.');
            }}
          >
            Reset all to Premiere Pro defaults
          </button>
          <button type="button" className={styles.primary} onClick={close}>
            Done
          </button>
        </footer>
      </div>
    </div>
  );
}
