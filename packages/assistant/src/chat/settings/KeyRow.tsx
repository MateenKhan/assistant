import { useRef, useState } from 'react';
import type { KeyCheck, KeyVerdict } from '../../browser/keys/key-check';
import { KeyProblemError, type KeyVault, type MaskedKey } from '../../browser/keys/key-vault';
import { DEFAULT_MODELS, liveModel, type ProviderId } from '../../browser/keys/providers';
import { useChatWords } from '../../chat-language/use-chat-words';
import type { Words } from '../../language/create-words';
import { IconButton } from '../../ui/IconButton';
import { Picker } from '../../ui/Picker';

export type KeyRowProps = {
  'data-testid': string;
  provider: ProviderId;
  name: string;
  masked: MaskedKey | undefined;
  model: string | undefined;
  models: readonly string[];
  verdictWords: Readonly<Record<KeyVerdict, string>>;
  vault: KeyVault;
  keyCheck: Pick<KeyCheck, 'checkSaved'>;
  onSaved: () => Promise<void>;
};

type Mode = 'idle' | 'entering' | 'confirm-remove';

type CheckState = { kind: 'none' } | { kind: 'checking' } | { kind: 'done'; verdict: KeyVerdict };

function safeMessage(error: unknown, secret: string, words: Words): string {
  if (error instanceof KeyProblemError) return words.say(`ai.key-problem.${error.problem}`);
  const message = error instanceof Error ? error.message : '';
  if (message === '' || (secret !== '' && message.includes(secret))) return words.say('ai.not-saved');
  return message;
}

function modelOptions(models: readonly string[], current: string): { value: string; label: string }[] {
  const all = models.includes(current) ? models : [current, ...models];
  return all.map((id) => ({ value: id, label: id }));
}

export function KeyRow({
  'data-testid': testId,
  provider,
  name,
  masked,
  model,
  models,
  verdictWords,
  vault,
  keyCheck,
  onSaved,
}: KeyRowProps) {
  const words = useChatWords();
  const [mode, setMode] = useState<Mode>('idle');
  const [problem, setProblem] = useState('');
  const [check, setCheck] = useState<CheckState>({ kind: 'none' });
  const field = useRef<HTMLInputElement>(null);
  const currentModel = model ? liveModel(model) : (models[0] ?? DEFAULT_MODELS[provider]);

  const save = async (): Promise<void> => {
    const input = field.current;
    const secret = input?.value ?? '';
    if (input) input.value = '';
    try {
      await vault.setKey(provider, secret);
      setProblem('');
      setCheck({ kind: 'none' });
      setMode('idle');
      await onSaved();
    } catch (error) {
      setProblem(safeMessage(error, secret.trim(), words));
    }
  };

  const remove = async (): Promise<void> => {
    await vault.removeKey(provider);
    setMode('idle');
    setCheck({ kind: 'none' });
    await onSaved();
  };

  const runCheck = async (): Promise<void> => {
    setCheck({ kind: 'checking' });
    try {
      const result = await keyCheck.checkSaved(provider, { modelId: currentModel, force: true });
      setCheck(result ? { kind: 'done', verdict: result.verdict } : { kind: 'none' });
    } catch {
      setCheck({ kind: 'done', verdict: 'failed' });
    }
  };

  const chooseModel = async (next: string): Promise<void> => {
    await vault.setPreferredModel(provider, next);
    await onSaved();
  };

  return (
    <li className="assistant-settings-key" data-testid={testId} data-provider={provider} data-saved={masked !== undefined}>
      <div className="assistant-settings-row">
        <span className="assistant-settings-name">{name}</span>
        {masked ? (
          <span className="assistant-settings-masked" data-testid={`${testId}-masked`}>
            {masked.masked}
          </span>
        ) : (
          <span className="assistant-settings-quiet" data-testid={`${testId}-empty`}>
            {words.say('ai.no-key')}
          </span>
        )}
        <span className="assistant-settings-actions">
          {mode === 'idle' && !masked ? (
            <IconButton icon="plus" aria-label={words.say('ai.add-key', { name })} data-testid={`${testId}-add`} onPress={() => setMode('entering')} />
          ) : null}
          {mode === 'idle' && masked ? (
            <>
              <IconButton icon="refresh" aria-label={words.say('ai.check-key', { name })} data-testid={`${testId}-check`} onPress={() => void runCheck()} />
              <IconButton icon="key" aria-label={words.say('ai.replace-key', { name })} data-testid={`${testId}-replace`} onPress={() => setMode('entering')} />
              <IconButton
                icon="trash"
                tone="danger"
                aria-label={words.say('ai.remove-key', { name })}
                data-testid={`${testId}-remove`}
                onPress={() => setMode('confirm-remove')}
              />
            </>
          ) : null}
        </span>
      </div>
      {mode === 'entering' ? (
        <div className="assistant-settings-row">
          <input
            ref={field}
            className="assistant-settings-field"
            type="password"
            autoComplete="off"
            spellCheck={false}
            aria-label={words.say('ai.key-field', { name })}
            placeholder={words.say('ai.paste-key', { name })}
            data-testid={`${testId}-field`}
            onKeyDown={(event) => {
              if (event.key === 'Enter') void save();
            }}
          />
          <span className="assistant-settings-actions">
            <IconButton icon="check" tone="accent" aria-label={words.say('ai.save-key', { name })} data-testid={`${testId}-save`} onPress={() => void save()} />
            <IconButton
              icon="close"
              aria-label={words.say('ai.cancel')}
              data-testid={`${testId}-cancel`}
              onPress={() => {
                setProblem('');
                setMode('idle');
              }}
            />
          </span>
        </div>
      ) : null}
      {mode === 'confirm-remove' ? (
        <div className="assistant-settings-row" role="group" aria-label={words.say('ai.ask-remove', { name })}>
          <span className="assistant-settings-ask" data-testid={`${testId}-ask`}>
            {words.say('ai.ask-remove', { name })}
          </span>
          <span className="assistant-settings-actions">
            <IconButton
              icon="check"
              tone="danger"
              aria-label={words.say('ai.yes-remove', { name })}
              data-testid={`${testId}-confirm`}
              onPress={() => void remove()}
            />
            <IconButton icon="close" aria-label={words.say('ai.keep-key', { name })} data-testid={`${testId}-keep`} onPress={() => setMode('idle')} />
          </span>
        </div>
      ) : null}
      {problem !== '' ? (
        <p className="assistant-settings-problem" role="alert" data-testid={`${testId}-problem`}>
          {problem}
        </p>
      ) : null}
      {check.kind !== 'none' ? (
        <p
          className="assistant-settings-verdict"
          role="status"
          data-testid={`${testId}-verdict`}
          data-verdict={check.kind === 'done' ? check.verdict : 'checking'}
        >
          {check.kind === 'done' ? verdictWords[check.verdict] : words.say('ai.checking')}
        </p>
      ) : null}
      {masked ? (
        <div className="assistant-settings-row">
          <span className="assistant-settings-label">{words.say('ai.model')}</span>
          <Picker
            aria-label={words.say('ai.key-model', { name })}
            data-testid={`${testId}-model`}
            options={modelOptions(models, currentModel)}
            value={currentModel}
            onChange={(next) => void chooseModel(next)}
          />
        </div>
      ) : null}
    </li>
  );
}
