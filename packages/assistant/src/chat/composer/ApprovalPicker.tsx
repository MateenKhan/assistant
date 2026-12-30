import { useId, useRef, useState, useSyncExternalStore } from 'react';
import type { ApprovalMode, ApprovalSession } from '../../actions/action-approvals';
import { useChatWords } from '../../chat-language/use-chat-words';
import { IconButton } from '../../ui/IconButton';
import './approval-picker.css';

const MODES = ['ask', 'auto', 'full', 'custom'] as const;

export function ApprovalPicker({ session, testId }: { session: ApprovalSession; testId: string }) {
  const current = useSyncExternalStore(session.subscribe, session.current, session.current);
  const { say } = useChatWords();
  const title = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const [mode, setMode] = useState<ApprovalMode>('ask');
  const [custom, setCustom] = useState<readonly string[]>([]);
  const close = () => {
    const element = dialog.current;
    if (element?.close) element.close();
    else element?.removeAttribute('open');
  };
  const open = () => {
    setMode(current.mode);
    setCustom(current.ids);
    const element = dialog.current;
    if (element?.showModal) element.showModal();
    else element?.setAttribute('open', '');
  };
  const labels = (level: ApprovalMode) => session.rules.filter(rule =>
    rule.level === 'auto' || (level === 'full' && rule.level === 'full')).map(rule => rule.label).join(', ');
  const always = session.rules.filter(rule => rule.level === 'always').map(rule => rule.label).join(', ');
  const elevated = current.mode === 'full' || session.rules.some(rule => rule.level === 'full' && current.ids.includes(rule.id));
  return (
    <>
      <IconButton icon={elevated ? 'warning' : current.ids.length ? 'check' : 'lock'}
        tone={elevated ? 'danger' : current.ids.length ? 'accent' : 'plain'} data-testid={testId}
        aria-label={say('approval.button', { mode: say('approval.' + current.mode) })} onPress={open} />
      <dialog ref={dialog} className="assistant-approval" aria-labelledby={title} data-testid={testId + '-dialog'}
        onKeyDown={event => event.stopPropagation()}>
        <header>
          <strong id={title}>{say('approval.title')}</strong>
          <IconButton icon="close" aria-label={say('approval.close')} data-testid={testId + '-close'} onPress={close} />
        </header>
        {MODES.map(option => (
          <label key={option} data-mode={option} data-selected={mode === option}>
            <input type="radio" name={title} checked={mode === option} onChange={() => setMode(option)} data-testid={testId + '-' + option} />
            <span><strong>{say('approval.' + option)}</strong>
              <small>{option === 'ask' || option === 'custom' ? say('approval.' + option + 'Hint') :
                labels(option) ? say('approval.allowed', { actions: labels(option) }) : say('approval.askHint')}</small>
            </span>
          </label>
        ))}
        {mode === 'custom' && session.rules.map(rule => (
          <label key={rule.id} data-mode={rule.level}>
            <input type="checkbox" checked={custom.includes(rule.id)} disabled={rule.level === 'always'}
              data-testid={testId + '-rule-' + rule.id}
              onChange={event => setCustom(event.target.checked ? [...custom, rule.id] : custom.filter(id => id !== rule.id))} />
            <span>{rule.label}</span>
          </label>
        ))}
        {always && <p>{say('approval.always', { actions: always })}</p>}
        <footer>
          <small>{say('approval.session')}</small>
          <IconButton icon="check" tone="accent" aria-label={say('approval.save')} data-testid={testId + '-save'}
            onPress={() => { session.choose(mode, custom); close(); }} />
        </footer>
      </dialog>
    </>
  );
}
