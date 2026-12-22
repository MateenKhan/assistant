import { IconButton } from '../../ui/IconButton';
import type { WindowSettings } from './window-settings';

export type EmptyChatProps = {
  settings: WindowSettings;
  onAsk?: (question: string) => void;
  'data-testid': string;
};

export function EmptyChat({ settings, onAsk, 'data-testid': testId }: EmptyChatProps) {
  const { labels } = settings;
  const examples = settings.examples.slice(0, settings.maxExamples);
  return (
    <div className="assistant-window-empty" data-testid={testId}>
      <p className="assistant-window-empty-line" data-testid={`${testId}-line`}>
        {labels.emptyLine}
      </p>
      {examples.length > 0 ? (
        <ul className="assistant-window-examples" aria-label={labels.examples} data-testid={`${testId}-examples`}>
          {examples.map((question, index) => (
            <li
              key={question}
              className="assistant-window-example"
              data-testid={`${testId}-example-${index}`}
              onClick={onAsk ? () => onAsk(question) : undefined}
            >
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
