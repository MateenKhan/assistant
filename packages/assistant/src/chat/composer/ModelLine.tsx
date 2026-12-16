import type { ModelInfo } from './composer-settings';

export type ModelLineProps = { model: ModelInfo; creditWord: string; 'data-testid': string };

export function ModelLine({ model, creditWord, 'data-testid': testId }: ModelLineProps) {
  return (
    <p className="assistant-model-line" data-testid={testId}>
      <span data-testid={`${testId}-name`}>{model.name}</span>
      {model.credits === undefined ? null : (
        <span data-testid={`${testId}-cost`}>
          {model.credits} {creditWord}
        </span>
      )}
    </p>
  );
}
