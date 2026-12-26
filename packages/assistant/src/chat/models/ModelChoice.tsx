import type { ModelPick } from '../../browser/keys/model-choice';
import type { ProviderId } from '../../browser/keys/providers';
import { useChatWords } from '../../chat-language/use-chat-words';
import { Picker } from '../../ui/Picker';

export type ModelChoiceProps = {
  options: readonly ModelPick[];
  value: ModelPick;
  onChoose: (pick: ModelPick) => void;
  'data-testid': string;
};

const APART = '/';

const nameOf = ({ provider, model }: ModelPick): string => `${provider}${APART}${model}`;

function pickOf(name: string): ModelPick {
  const at = name.indexOf(APART);
  return { provider: name.slice(0, at) as ProviderId, model: name.slice(at + 1) };
}

export function ModelChoice({ options, value, onChoose, 'data-testid': testId }: ModelChoiceProps) {
  const words = useChatWords();
  return (
    <div className="assistant-model-choice">
      <Picker
        aria-label={words.say('models.choose')}
        data-testid={testId}
        typing={false}
        options={options.map((pick) => ({ value: nameOf(pick), label: pick.model }))}
        value={nameOf(value)}
        onChange={(name) => onChoose(pickOf(name))}
      />
    </div>
  );
}
