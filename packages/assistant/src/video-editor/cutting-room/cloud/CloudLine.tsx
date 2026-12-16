import { DEVICE_ONLY_WORDS, KEEP_ONLINE_WORDS, PRESETS_DEVICE_WORDS, useCloud, type PlanPrompt } from './cloud-state';
import { storageWords } from './sync-rules';
import styles from './cloud-view.module.css';

const SEE_PLANS = 'See the plans';

function PromptLine({ prompt, testId }: Readonly<{ prompt: PlanPrompt; testId: string }>): JSX.Element {
  return (
    <p className={styles.line} data-testid={testId}>
      {prompt.message}{' '}
      {prompt.upgradeUrl && (
        <a href={prompt.upgradeUrl} data-testid={`${testId}-link`}>
          {prompt.linkWords ?? SEE_PLANS}
        </a>
      )}
    </p>
  );
}

export function ProjectsCloudLine(): JSX.Element | null {
  const mode = useCloud((state) => state.mode);
  const storage = useCloud((state) => state.storage);
  const plansUrl = useCloud((state) => state.plansUrl);
  const quota = useCloud((state) => state.quota);
  return (
    <>
      {mode === 'online' && storage && (
        <p className={styles.line} data-testid="editor-projects-storage">
          {storageWords(storage)}
        </p>
      )}
      {mode === 'device' && (
        <>
          <p className={styles.line} data-testid="editor-projects-device-only">
            {DEVICE_ONLY_WORDS}
          </p>
          <PromptLine prompt={{ message: KEEP_ONLINE_WORDS, upgradeUrl: plansUrl }} testId="editor-projects-plan" />
        </>
      )}
      {mode === 'online' && quota && <PromptLine prompt={quota} testId="editor-projects-quota" />}
    </>
  );
}

export function PresetsCloudLine(): JSX.Element | null {
  const mode = useCloud((state) => state.mode);
  const plansUrl = useCloud((state) => state.plansUrl);
  const locked = useCloud((state) => state.presetsLocked);
  if (locked && mode === 'online') return <PromptLine prompt={locked} testId="cutting-presets-locked" />;
  if (mode !== 'device') return null;
  return <PromptLine prompt={{ message: `${PRESETS_DEVICE_WORDS} ${KEEP_ONLINE_WORDS}`, upgradeUrl: plansUrl }} testId="cutting-presets-locked" />;
}
