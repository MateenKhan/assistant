import { useRef, useState } from 'react';
import { IconButton } from '../../components/IconButton';
import { PRESET_FILE_ENDINGS, supportedApps } from '../../packages/preset-import/readers';
import { IconPresets } from '../legacy/cutting-room/host/icons';
import { type ImportReport, importPresetFiles } from './import-presets';
import styles from './preset-list.module.css';

const MOST_LINES_SHOWN = 6;

/** Opens preset files from other apps (Premiere Pro first) and shows what came in and what was left out. */
export function ImportPresetsButton(): JSX.Element {
  const input = useRef<HTMLInputElement>(null);
  const [report, setReport] = useState<ImportReport | null>(null);
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);
  const take = async (files: FileList | null): Promise<void> => {
    if (!files || files.length === 0) return;
    setBusy(true);
    try {
      setReport(await importPresetFiles([...files]));
      setOpen(false);
    } finally {
      setBusy(false);
      if (input.current) input.current.value = '';
    }
  };
  const lines = report?.lines ?? [];
  const shown = open ? lines : lines.slice(0, MOST_LINES_SHOWN);
  return (
    <>
      <IconButton
        icon={IconPresets}
        label={`Import presets from another app: ${supportedApps()}`}
        caption={busy ? 'Reading…' : 'Import'}
        testId="animate-preset-import"
        disabled={busy}
        onClick={() => input.current?.click()}
      />
      <input
        ref={input}
        type="file"
        accept={PRESET_FILE_ENDINGS}
        multiple
        hidden
        data-testid="animate-preset-import-file"
        onChange={(event) => void take(event.target.files)}
      />
      {report && (
        <span className={styles.report} role="status" data-testid="animate-preset-import-report">
          {shown.map((line) => (
            <span key={line}>{line}</span>
          ))}
          {lines.length > MOST_LINES_SHOWN && (
            <button type="button" className={styles.more} onClick={() => setOpen(!open)} data-testid="animate-preset-import-more">
              {open ? 'Show less' : `Show all ${lines.length} lines`}
            </button>
          )}
        </span>
      )}
    </>
  );
}
