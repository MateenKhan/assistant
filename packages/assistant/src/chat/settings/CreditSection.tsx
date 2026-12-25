import { useChatWords } from '../../chat-language/use-chat-words';
import { Picker } from '../../ui/Picker';
import { meterText, type CreditInfo, type CreditMeter } from './ai-settings-config';

export type CreditSectionProps = {
  'data-testid': string;
  credits: CreditInfo | undefined;
  creditModel: string | null;
  onModel: (model: string) => void;
};

const METERS: readonly { key: 'freeToday' | 'plan' | 'bought'; label: string }[] = [
  { key: 'freeToday', label: 'ai.free-today' },
  { key: 'plan', label: 'ai.plan' },
  { key: 'bought', label: 'ai.bought' },
];

function share(meter: CreditMeter): number {
  if (meter.of === undefined || meter.of <= 0) return 1;
  return Math.min(Math.max(meter.left / meter.of, 0), 1);
}

export function CreditSection({ 'data-testid': testId, credits, creditModel, onModel }: CreditSectionProps) {
  const words = useChatWords();
  const models = credits?.models ?? [];
  return (
    <section className="assistant-settings-section" data-testid={testId} aria-labelledby={`${testId}-title`}>
      <h3 className="assistant-settings-heading" id={`${testId}-title`}>
        {words.say('ai.credits')}
      </h3>
      {METERS.map(({ key, label }) => {
        const meter = credits?.[key];
        if (!meter) return null;
        return (
          <div className="assistant-settings-meter" key={key} data-testid={`${testId}-${key}`}>
            <div className="assistant-settings-row">
              <span className="assistant-settings-label">{words.say(label)}</span>
              <span className="assistant-settings-number" data-testid={`${testId}-${key}-text`}>
                {meterText(meter, words)}
              </span>
            </div>
            <div className="assistant-settings-bar" aria-hidden="true">
              <span className="assistant-settings-bar-fill" style={{ transform: `scaleX(${share(meter)})` }} />
            </div>
          </div>
        );
      })}
      {models.length > 0 ? (
        <div className="assistant-settings-row">
          <span className="assistant-settings-label">{words.say('ai.model')}</span>
          <Picker
            aria-label={words.say('ai.credit-model')}
            data-testid={`${testId}-model`}
            options={models.map((model) => ({
              value: model.id,
              label: words.count('ai.model-price', model.creditsPerMessage, { name: model.name }),
            }))}
            value={creditModel ?? models[0]?.id ?? null}
            onChange={onModel}
          />
        </div>
      ) : null}
    </section>
  );
}
