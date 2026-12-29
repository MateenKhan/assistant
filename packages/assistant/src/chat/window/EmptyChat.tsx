import { IconButton } from '../../ui/IconButton';
import { useDayPart } from './use-day-part';
import type { WindowSettings } from './window-settings';

export type EmptyChatProps = {
  settings: WindowSettings;
  onAsk?: (question: string) => void;
  'data-testid': string;
};

export function EmptyChat({ settings, onAsk, 'data-testid': testId }: EmptyChatProps) {
  const { labels, assistantName, personName, greeting } = settings;
  const part = useDayPart();
  const examples = settings.examples.slice(0, settings.maxExamples);
  return (
    <div className="assistant-window-empty" data-testid={testId}>
      <div className="assistant-window-hello">
        {assistantName ? (
          <p className="assistant-window-empty-name" dir="auto" data-testid={`${testId}-name`}>
            {assistantName}
          </p>
        ) : null}
        {greeting ? (
          <p className="assistant-window-greeting" data-testid={`${testId}-greeting`}>
            {labels.greeting(part, personName)}
          </p>
        ) : null}
        <p className={greeting ? 'assistant-window-empty-line' : 'assistant-window-greeting'} data-testid={`${testId}-line`}>
          {labels.emptyLine}
        </p>
      </div>
      {examples.length > 0 ? (
        <ul className="assistant-window-examples" aria-label={labels.examples} data-testid={`${testId}-examples`}>
          {examples.map((question, index) => (
            <li
              key={question}
              className="assistant-window-example"
              data-testid={`${testId}-example-${index}`}
              onClick={onAsk ? () => onAsk(question) : undefined}
            >
              {settings.exampleIcon ? <span aria-hidden="true">{settings.exampleIcon(question, index)}</span> : null}
              <span className="assistant-window-example-text">{question}</span>
              {onAsk ? (
                <IconButton
                  icon="arrow-up"
                  size="small"
                  aria-label={labels.askExample(question)}
                  data-testid={`${testId}-example-${index}-ask`}
                />
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
