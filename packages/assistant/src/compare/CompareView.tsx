import { useEffect, useMemo, useRef, useState } from 'react';
import { languageMarks, useLanguages } from '../language/language-context';
import type { LanguageFile } from '../language/language-file';
import { changedOnly } from '../language/labels-of';
import { LanguageScope } from '../language/LanguageScope';
import { IconButton } from '../ui/IconButton';
import { Picker } from '../ui/Picker';
import { Toggle } from '../ui/Toggle';
import { CompareCard } from './CompareCard';
import type { CompareModel, ComparePart, CompareRequest, CompareTurn } from './compare-events';
import { ALL_MODELS, compareLabels, compareWords, DEFAULT_COMPARE_LABELS, DEFAULT_COMPARE_SETTINGS, type CompareSettings } from './compare-settings';
import { applyCompareEvent, EMPTY_COMPARE, finalAnswer, type CompareState } from './compare-state';
import type { CompareTransport } from './compare-transport';
import './compare.css';

export type UsedAnswer = { text: string; model: string; part: ComparePart };

export type CompareViewProps = {
  transport: CompareTransport;
  models?: readonly CompareModel[];
  settings?: Partial<CompareSettings>;
  languages?: readonly LanguageFile[];
  onUseAnswer?: (answer: UsedAnswer) => void;
};

export function CompareView({ languages, ...view }: CompareViewProps) {
  return (
    <LanguageScope languages={languages}>
      <CompareInLanguage {...view} />
    </LanguageScope>
  );
}

function CompareInLanguage({ transport, models = [], settings, onUseAnswer }: Omit<CompareViewProps, 'languages'>) {
  const languages = useLanguages();
  const options = { ...DEFAULT_COMPARE_SETTINGS, ...settings };
  const labels = useMemo(
    () => ({ ...compareLabels(compareWords(languages)), ...changedOnly(settings?.labels ?? {}, DEFAULT_COMPARE_LABELS) }),
    [languages, settings?.labels],
  );
  const [state, setState] = useState<CompareState>(EMPTY_COMPARE);
  const [chosenLeader, setChosenLeader] = useState<string | null>(null);
  const [combine, setCombine] = useState(options.combine);
  const [target, setTarget] = useState(options.target);
  const [draft, setDraft] = useState('');
  const [running, setRunning] = useState(false);
  const history = useRef<CompareTurn[]>([]);
  const abort = useRef<AbortController | null>(null);
  const leader = chosenLeader ?? state.leader;

  useEffect(() => () => abort.current?.abort(), []);

  const known = useMemo(() => {
    const byId = new Map<string, CompareModel>(models.map((model) => [model.id, model]));
    for (const card of state.cards) if (!byId.has(card.id)) byId.set(card.id, card);
    return [...byId.values()];
  }, [models, state.cards]);
  const targets = useMemo(
    () => [{ value: ALL_MODELS, label: labels.allModels }, ...known.map((model) => ({ value: model.id, label: model.label }))],
    [known, labels.allModels],
  );

  const send = async (): Promise<void> => {
    const content = draft.trim();
    if (content === '' || running) return;
    const messages: CompareTurn[] = [...history.current, { role: 'user', content }];
    const request: CompareRequest = { messages, combine };
    if (target !== ALL_MODELS) request.models = [target];
    if (chosenLeader) request.leader = chosenLeader;
    const controller = new AbortController();
    abort.current = controller;
    setDraft('');
    setRunning(true);
    let latest = EMPTY_COMPARE;
    try {
      for await (const event of transport.send(request, { signal: controller.signal })) {
        latest = applyCompareEvent(latest, event);
        setState(latest);
      }
    } catch {
      latest = { ...latest };
    } finally {
      history.current = [...messages, { role: 'assistant', content: finalAnswer(latest, chosenLeader ?? latest.leader) }];
      setRunning(false);
    }
  };

  const use = (text: string, model: string, part: ComparePart): void => {
    const last = history.current.at(-1);
    if (last?.role === 'assistant') history.current = [...history.current.slice(0, -1), { role: 'assistant', content: text }];
    onUseAnswer?.({ text, model, part });
  };

  return (
    <section className="assistant-root assistant-compare" aria-label={labels.view} data-testid="compare-view" {...languageMarks(languages)}>
      <div className="assistant-compare-cards" data-testid="compare-cards">
        {state.cards.map((card) => (
          <CompareCard
            key={card.id}
            card={card}
            labels={labels}
            kind="answer"
            leader={card.id === leader}
            onLead={() => setChosenLeader(card.id)}
            onUse={() => use(card.text, card.id, 'answer')}
          />
        ))}
      </div>
      {state.combined ? (
        <CompareCard
          card={state.combined}
          labels={labels}
          kind="combined"
          leader={false}
          onUse={() => use(state.combined?.text ?? '', state.combined?.id ?? '', 'combined')}
        />
      ) : null}
      <div className="assistant-compare-controls">
        <Toggle aria-label={labels.combine} data-testid="compare-combine" checked={combine} onChange={setCombine} />
        <div className="assistant-compare-target">
          <Picker aria-label={labels.target} data-testid="compare-target" options={targets} value={target} onChange={setTarget} />
        </div>
      </div>
      <div className="assistant-compare-composer">
        <textarea
          className="assistant-compare-input"
          aria-label={labels.input}
          data-testid="compare-input"
          rows={2}
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && !event.shiftKey) {
              event.preventDefault();
              void send();
            }
          }}
        />
        {running ? (
          <IconButton icon="stop" aria-label={labels.stop} data-testid="compare-stop" onPress={() => abort.current?.abort()} />
        ) : (
          <IconButton icon="send" tone="accent" aria-label={labels.send} data-testid="compare-send" onPress={() => void send()} />
        )}
      </div>
    </section>
  );
}
