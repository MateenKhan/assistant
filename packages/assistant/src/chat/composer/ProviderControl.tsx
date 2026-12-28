import { useEffect, useId, useState, type ReactNode } from 'react';
import type { ProviderLimit, ProviderUsage, RecordedUsage } from '../../provider-usage';
import { useChatWords } from '../../chat-language/use-chat-words';
import { providerPaths } from './provider-paths';
import './provider-control.css';

const brands: Record<string, { title: string; path: string }> = {
  'chatgpt-plan': { title: 'ChatGPT', path: providerPaths.openai },
  openai: { title: 'OpenAI', path: providerPaths.openai },
  google: { title: 'Gemini', path: providerPaths.gemini },
  anthropic: { title: 'Claude', path: providerPaths.claude },
  deepseek: { title: 'DeepSeek', path: providerPaths.deepseek },
};

export type ProviderControlInput = ProviderUsage & {
  logo?: ReactNode;
  providerLabel?: string;
  recorded?: RecordedUsage | null;
  models?: readonly { id: string; label: string }[];
  onModelChange?: (id: string) => void;
  account?: { name: string; photo?: string; onSignOut?: () => void };
  disabled?: boolean;
  details?: ReactNode;
};

export function ProviderLogo({ provider }: { provider: string }) {
  const brand = Object.hasOwn(brands, provider) ? brands[provider] : undefined;
  if (!brand) return <span aria-hidden="true">{provider.slice(0, 1).toUpperCase()}</span>;
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" fillRule="evenodd" role="img" aria-label={brand.title}>
      <path d={brand.path} />
    </svg>
  );
}

function AccountIcon({ name, photo }: { name: string; photo?: string }) {
  const [failed, setFailed] = useState<string>();
  const initials = name.split('@')[0]!.trim().split(/[\s._-]+/).slice(0, 2).map((word) => Array.from(word)[0]).join('').toUpperCase();
  return (
    <span className="assistant-provider-avatar" aria-hidden="true">
      {photo && photo !== failed ? (
        <img src={photo} referrerPolicy="no-referrer" alt="" onError={() => setFailed(photo)} />
      ) : initials || '?'}
    </span>
  );
}

function resetText(at: number, now: number): string {
  const minutes = Math.ceil((at - now) / 60000);
  if (minutes < 60) return minutes + 'm';
  return Math.floor(minutes / 60) + 'h ' + minutes % 60 + 'm';
}

function usageText(limit: ProviderLimit, now: number, say: ReturnType<typeof useChatWords>['say']): string {
  const used = limit.usedPercent;
  const amount = used === undefined ? (limit.remaining === undefined ? '' : say('provider.left', { n: limit.remaining })) : say('provider.used', { n: Math.round(used * 10) / 10 });
  return [limit.label, amount, limit.resetsAt ? say('provider.reset', { duration: resetText(limit.resetsAt, now) }) : ''].filter(Boolean).join(' · ');
}

type ModelProps = {
  value: ProviderControlInput;
  picker?: ReactNode;
  'data-testid': string;
};

export function ProviderModel({ value, picker, 'data-testid': testId }: ModelProps) {
  const { provider, model, models, onModelChange } = value;
  const { say } = useChatWords();
  const label = models?.find((row) => row.id === model)?.label ?? model;
  return (
    <div className="assistant-provider-picker" data-testid={testId}>
      {value.logo ?? <ProviderLogo provider={provider} />}
      {picker ?? (models?.length && onModelChange ? (
        <select aria-label={say('provider.choose')} title={label} value={model} disabled={value.disabled}
          data-testid={testId + '-model'} onChange={(event) => onModelChange(event.currentTarget.value)}>
          {models.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
        </select>
      ) : <span className="assistant-provider-model" title={label}>{label}</span>)}
    </div>
  );
}

export function ProviderControl({ value, expanded = false, 'data-testid': testId = 'assistant-provider' }: {
  expanded?: boolean;
  value: ProviderControlInput;
  'data-testid'?: string;
}) {
  const { provider, model, account, models, limits, inputTokens, outputTokens, recorded } = value;
  const isPlan = provider === 'chatgpt-plan';
  const providerName = value.providerLabel ?? (Object.hasOwn(brands, provider) ? brands[provider]!.title : provider);
  const [open, setOpen] = useState(false);
  const { say, language } = useChatWords();
  const id = useId();
  const [now, setNow] = useState(Date.now);
  const timed = limits?.some((limit) => limit.resetsAt !== undefined);
  useEffect(() => {
    if (!timed) return;
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 15000);
    return () => clearInterval(timer);
  }, [timed, limits]);
  const current = limits?.filter((limit) => limit.resetsAt === undefined || limit.resetsAt > now) ?? [];
  const quota = current[0];
  const count = inputTokens === undefined && outputTokens === undefined ? undefined : (inputTokens ?? 0) + (outputTokens ?? 0);
  const brief = quota ? usageText(quota, now, say) : count === undefined ? say('provider.usage') : say('provider.tokens', { n: count });
  const label = models?.find((row) => row.id === model)?.label ?? model;
  return (
    <div className="assistant-provider-control" data-testid={testId} onKeyDown={(event) => {
      if (event.key === 'Escape' && open) { event.stopPropagation(); setOpen(false); }
    }}>
      <div className="assistant-provider-row">
        {expanded ? (
          <>
            {value.logo ?? <ProviderLogo provider={provider} />}
            <strong className="assistant-provider-model" title={providerName}>{providerName}</strong>
            {account ? <AccountIcon {...account} /> : null}
          </>
        ) : (
          <>
            <ProviderModel value={value} data-testid={testId + '-picker'} />
            <button type="button" className="assistant-provider-summary" aria-controls={id} aria-expanded={open}
              data-testid={testId + '-usage'} onClick={() => setOpen(!open)} title={say(account ? 'provider.account' : 'provider.usage')}>
              <span>{brief}</span>
              {account ? <AccountIcon {...account} /> : null}
            </button>
          </>
        )}
      </div>
      <div id={id} className="assistant-provider-details" hidden={!expanded && !open}>
        {expanded ? <div className="assistant-provider-active-model">{say('provider.model')} <span>{label}</span></div> : null}
        {recorded || (recorded === null && count === undefined) ? (
          <>
            <h3>{say('provider.local')}</h3>
            <dl className="assistant-provider-totals">
              <div><dt>{say('provider.requests')}</dt><dd>{(recorded?.requests ?? 0).toLocaleString(language)}</dd></div>
              <div><dt>{say('provider.total')}</dt><dd>{((recorded?.inputTokens ?? 0) + (recorded?.outputTokens ?? 0)).toLocaleString(language)}</dd></div>
            </dl>
            {recorded ? (
              <>
                <div>{say('provider.split', { input: recorded.inputTokens, output: recorded.outputTokens })}</div>
                <div>{say('provider.since', { date: new Date(recorded.since).toLocaleString(language, { dateStyle: 'medium', timeStyle: 'short' }) })}</div>
              </>
            ) : <div>{say('provider.empty')}</div>}
          </>
        ) : expanded ? <h3>{say('provider.usage')}</h3> : null}
        {current.map((limit, index) => <div key={index}>{usageText(limit, now, say)}</div>)}
        {count !== undefined && !recorded ? <div>{say('provider.last', { input: inputTokens ?? 0, output: outputTokens ?? 0 })}</div> : null}
        {!isPlan && value.credits !== undefined ? <div>{say('provider.credits', { n: value.credits })}</div> : null}
        {isPlan ? (
          <a className="assistant-provider-manage" href="https://chatgpt.com/settings/usage" target="_blank" rel="noopener noreferrer">
            {say('provider.manage')}
          </a>
        ) : !current.length && count === undefined && recorded === undefined ? <div>{say('provider.unavailable')}</div> : null}
        {value.details}
        {account?.onSignOut ? <button type="button" data-testid={testId + '-sign-out'} disabled={value.disabled} onClick={account.onSignOut}>{say('provider.logout')}</button> : null}
      </div>
    </div>
  );
}
