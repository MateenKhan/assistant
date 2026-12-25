import { useMemo, useState, type ComponentType } from 'react';
import type { CardDevice } from '../card-data/answer-card';
import { deviceByPointer } from '../card-data/device-by-pointer';
import { drawableCards } from '../card-data/read-cards';
import { languageMarks, useLanguages } from '../language/language-context';
import type { LanguageFile } from '../language/language-file';
import { LanguageScope } from '../language/LanguageScope';
import { IconButton } from '../ui/IconButton';
import { CardContext, type CardSurroundings } from './card-context';
import type { PressCard } from './card-press';
import { resolveCardSettings, type CardSettingsInput } from './card-settings';
import { CardView, type CardViewProps } from './CardView';
import { cardWords } from './card-words';
import '../chat/window/window-tokens.css';
import './cards.css';

export type CardListProps = {
  cards: unknown;
  settings?: CardSettingsInput;
  languages?: readonly LanguageFile[];
  device?: CardDevice;
  kinds?: Readonly<Record<string, ComponentType<CardViewProps>>>;
  onPress?: PressCard;
  onAsk?: (question: string) => void;
  'data-testid'?: string;
};

export function CardList({ cards, settings, languages: given, device, kinds, onPress, onAsk, 'data-testid': testId = 'answer-cards' }: CardListProps) {
  const languages = useLanguages(given);
  const drawn = useMemo(() => drawableCards(cards), [cards]);
  const words = useMemo(() => cardWords(languages), [languages]);
  const resolved = useMemo(() => resolveCardSettings(settings), [settings]);
  const [all, setAll] = useState(false);
  const around = useMemo<CardSurroundings>(
    () => ({
      settings: resolved,
      words,
      device: device ?? deviceByPointer(),
      locale: resolved.locale ?? languages[0]?.language,
      handlers: { onPress, onAsk },
    }),
    [resolved, words, device, languages, onPress, onAsk],
  );
  if (drawn.length === 0) return null;
  const shown = all ? drawn : drawn.slice(0, Math.max(1, resolved.maxShown));
  return (
    <LanguageScope languages={languages}>
      <CardContext.Provider value={around}>
        <section className="assistant-cards" {...languageMarks(languages)} aria-label={words.say('cards.list')} data-testid={testId}>
          <ul className="assistant-cards-list" data-layout={resolved.layout}>
            {shown.map((card) => {
              const View = (card.kind !== undefined && kinds && Object.hasOwn(kinds, card.kind) ? kinds[card.kind] : undefined) ?? CardView;
              return (
                <li key={card.id}>
                  <View card={card} />
                </li>
              );
            })}
          </ul>
          {shown.length < drawn.length ? (
            <div className="assistant-cards-more">
              <span data-testid={`${testId}-count`}>{words.say('cards.shown', { shown: shown.length, total: drawn.length })}</span>
              <IconButton
                icon="chevron"
                size="small"
                aria-label={words.count('cards.show-all', drawn.length)}
                data-testid={`${testId}-all`}
                onPress={() => setAll(true)}
              />
            </div>
          ) : null}
        </section>
      </CardContext.Provider>
    </LanguageScope>
  );
}
