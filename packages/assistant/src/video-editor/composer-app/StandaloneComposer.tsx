import { useEffect, useState } from 'react';
import animateStyles from '../animate/animate-view.module.css';
import { AnimateToolGrid } from '../animate/desktop/AnimateToolGrid';
import { AnimateToolOptions } from '../animate/desktop/AnimateToolOptions';
import phoneStyles from '../animate/phone/animate-phone.module.css';
import { PhoneToolBar } from '../animate/phone/PhoneToolBar';
import { PhoneToolSheet } from '../animate/phone/PhoneToolSheet';
import type { AnimateToolRow } from '../animate/tools/animate-tool-row';
import { AUDIO_TOOL_ROWS } from '../animate/tools/audio-tool-rows';
import { COMPOSER_TOOL_ROWS } from '../animate/tools/composer-tool-rows';
import { SOUND_TOOL_ROWS } from '../animate/tools/sound-tool-rows';
import { usePhoneLayout } from '../components/tree/coarse-pointer';
import { closeSheetWhenPadsShow, openSheetWhenInstrumentsAsked, showPads, useComposerUi } from '../packages/composer';
import { ComposerGate, useComposerLocked } from './ComposerGate';
import { ComposerSplit } from './ComposerSplit';
import styles from './standalone-composer.module.css';
import { useTabletLayout } from './tablet-layout';
import { keyOf } from '../cutting-room/storage/storage-keys';

const SOUND_TOOL_IDS: readonly string[] = ['composer', 'audio', 'beats', 'equaliser', 'noise', 'loudness'];
const TOOL_KEY = 'composer-page-tool';
const SOUND_TOOL_ROWS_ALL: readonly AnimateToolRow[] = [...AUDIO_TOOL_ROWS, ...SOUND_TOOL_ROWS, ...COMPOSER_TOOL_ROWS];

function storedTool(): string {
  const id = localStorage.getItem(keyOf(TOOL_KEY));
  return id && SOUND_TOOL_IDS.includes(id) ? id : 'composer';
}

function toolIdFor(id: string, composerLocked: boolean): string {
  return composerLocked && id === 'composer' ? 'audio' : id;
}

function PhoneComposer({ rows }: Readonly<{ rows: readonly AnimateToolRow[] }>): JSX.Element {
  const [openId, setOpenId] = useState<string | null>(null);
  const openRow = rows.find((row) => row.id === openId) ?? null;
  const composerLocked = useComposerLocked();
  useEffect(() => closeSheetWhenPadsShow(() => setOpenId(null)), []);
  useEffect(() => (composerLocked ? undefined : openSheetWhenInstrumentsAsked(() => setOpenId('composer'))), [composerLocked]);
  return (
    <div className={`${animateStyles.screen} ${phoneStyles.root} ${styles.phoneRoot}`} data-testid="composer-page">
      <main className={styles.work}>
        <ComposerGate>
          <ComposerSplit />
        </ComposerGate>
      </main>
      <PhoneToolBar rows={rows} openId={openId} label="Music tools" onToggle={(row) => setOpenId(row.id === openId ? null : row.id)} />
      {openRow && <PhoneToolSheet row={openRow} onClose={() => setOpenId(null)} />}
    </div>
  );
}

export function StandaloneComposer(): JSX.Element {
  const phone = usePhoneLayout();
  const tablet = useTabletLayout();
  const shown = useComposerUi((state) => state.shown);
  const composerLocked = useComposerLocked();
  const [toolId, setToolId] = useState(storedTool);
  const rows = SOUND_TOOL_IDS.flatMap((id) => SOUND_TOOL_ROWS_ALL.filter((row) => row.id === id));
  const shownToolId = toolIdFor(toolId, composerLocked);
  const row = rows.find((one) => one.id === shownToolId) ?? rows[0];
  useEffect(() => {
    if (!shown && !composerLocked) showPads(useComposerUi.getState().instrument);
  }, [shown, composerLocked]);
  const select = (id: string): void => {
    setToolId(id);
    localStorage.setItem(keyOf(TOOL_KEY), id);
  };
  if (phone && !tablet) return <PhoneComposer rows={rows} />;
  return (
    <div className={`${animateStyles.screen} ${styles.frame}`} data-tablet={tablet ? 'true' : 'false'}>
      <div className={styles.page} data-testid="composer-page">
        <aside className={styles.options}>
          <AnimateToolGrid rows={rows} selectedId={row?.id ?? ''} onSelect={select} />
          <AnimateToolOptions row={row} />
        </aside>
        <main className={styles.work}>
          <ComposerGate>
            <ComposerSplit />
          </ComposerGate>
        </main>
      </div>
    </div>
  );
}
